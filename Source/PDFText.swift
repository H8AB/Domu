import Foundation
import CoreText
import PDFKit
import zlib

// Quartz sometimes encodes a shared Han glyph with the radical's Unicode value.
// Restrict substitutions to visible Han characters that actually occurred on the canvas.
enum PDFText {
    static let aliases: [UInt16: UInt16] = {
        let font = CTFontCreateWithName("PingFangSC-Regular" as CFString, 16, nil)
        let chars = Array(UInt16(0x2e80)...UInt16(0x9fff))
        var glyphs = [CGGlyph](repeating: 0, count: chars.count)
        _ = CTFontGetGlyphsForCharacters(font, chars, &glyphs, chars.count)
        var han = [CGGlyph: UInt16]()
        for i in chars.indices where chars[i] >= 0x3400 && glyphs[i] != 0 { han[glyphs[i]] = chars[i] }
        var result = [UInt16: UInt16]()
        for i in chars.indices where chars[i] <= 0x2fdf {
            let code = chars[i]
            if let original = han[glyphs[i]] { result[code] = original }
            if code >= 0x2f00, let scalar = UnicodeScalar(code) {
                let value = String(scalar).precomposedStringWithCompatibilityMapping
                if value.utf16.count == 1, let unified = value.utf16.first, unified >= 0x3400 {
                    result[code] = unified
                }
            }
        }
        return result
    }()

    // Only handles the classic, single-section xref produced by our Quartz renderer.
    // Keep all drawing and font bytes intact. Unsupported encodings pass through.
    static func repair(_ pdf: Data, visible: Set<UInt16>) -> Data {
        let map = aliases.filter { !visible.contains($0.key) && visible.contains($0.value) }
        guard !map.isEmpty, let marker = pdf.range(of: Data("\nstartxref\n".utf8), options: .backwards),
              let xref = Int(String(decoding: pdf[marker.upperBound...].prefix(20).prefix(while: { $0 >= 48 && $0 <= 57 }), as: UTF8.self)),
              xref > 0, xref < marker.lowerBound, marker.lowerBound - xref < 16_000_000 else { return pdf }
        let tail = String(decoding: pdf[xref..<marker.lowerBound], as: UTF8.self)
        let parts = tail.components(separatedBy: "\ntrailer\n")
        guard parts.count == 2, !parts[1].contains("/Prev"), !parts[1].contains("/Encrypt"),
              let end = parts[1].range(of: ">>",options:.backwards) else { return pdf }
        let rows = parts[0].split(separator:"\n")
        guard rows.count > 2, rows[0] == "xref", rows[1] == "0 \(rows.count-2)" else { return pdf }
        // A line break can occur before any number in a Quartz object reference.
        var refsToMap = Set<Int>()
        let token = Data("/ToUnicode".utf8)
        var cursor = 0
        while cursor < xref, let hit = pdf.range(of:token, in:cursor..<xref) {
            cursor = hit.upperBound
            let fields = String(decoding:pdf[cursor..<min(xref,cursor+40)],as:UTF8.self).split(whereSeparator: { $0.isWhitespace })
            if fields.count >= 3, let n = Int(fields[0]), fields[1] == "0", fields[2] == "R" { refsToMap.insert(n) }
        }
        var changes: [(Int,Data)] = []
        let streamStart = Data("stream\n".utf8)
        for (id,row) in rows.dropFirst(2).enumerated() {
            guard refsToMap.contains(id), row.contains(" n"), let start = Int(row.prefix(10)), start > 0, start < xref else {continue}
            let range = start..<min(start+120,xref)
            guard let startData = pdf.range(of:streamStart,in:range)?.upperBound else {continue}
            let header = String(decoding:pdf[start..<startData],as:UTF8.self)
            guard header.hasPrefix("\(id) 0 obj\n<<"), header.contains("/FlateDecode"),
                  let lengthField = header.range(of:"/Length "),
                  let size = Int(header[lengthField.upperBound...].prefix(while: { $0.isNumber })),
                  size > 0, size < 1_000_000, size <= xref-startData else {continue}
            var length = uLongf(min(4_000_000, size * 24 + 1024))
            var bytes = [UInt8](repeating:0,count:Int(length))
            let status = pdf.withUnsafeBytes { buf in
                uncompress(&bytes, &length, buf.bindMemory(to:UInt8.self).baseAddress!.advanced(by:startData),uLong(size))
            }
            guard status == Z_OK, let cmap = String(bytes:bytes.prefix(Int(length)),encoding:.ascii),
                  cmap.contains("begincmap") else {continue}
            let fixed = corrected(cmap, map:map)
            if fixed != cmap { changes.append((id,Data(fixed.utf8))) }
        }
        guard !changes.isEmpty else {return pdf}
        // Append a PDF incremental update containing only the corrected ToUnicode objects.
        var output = pdf
        var refs = "xref\n"
        for (id,stream) in changes {
            output.append(10)
            refs += "\(id) 1\n" + String(format:"%010lld 00000 n \n",Int64(output.count))
            output.append(contentsOf:"\(id) 0 obj\n<< /Length \(stream.count) >>\nstream\n".utf8)
            output.append(stream)
            output.append(contentsOf:"\nendstream\nendobj\n".utf8)
        }
        let trailer = parts[1][..<end.lowerBound]
        output.append(contentsOf:"\(refs)trailer\n\(trailer) /Prev \(xref) >>\nstartxref\n\(output.count)\n%%EOF\n".utf8)
        guard let check = PDFDocument(data:output), check.pageCount > 0 else {return pdf}
        return output
    }

    private static func corrected(_ cmap:String, map:[UInt16:UInt16]) -> String {
        var fields = 0
        return cmap.components(separatedBy:"\n").map { line in
            if line.hasSuffix("beginbfrange") { fields = 3 }
            if line.hasSuffix("beginbfchar") { fields = 2 }
            if line.hasPrefix("endbf") { fields = 0 }
            guard fields > 0, line.first == "<", line.last == ">" else { return line }
            let codes = line.dropFirst().dropLast().components(separatedBy:"><")
            guard codes.count == fields, let target = codes.last, target.count == 4,
                  let code = UInt16(target,radix:16) else { return line }
            if fields == 3, codes[0] != codes[1] {
                // Adjacent radicals may share one range but map to unrelated Han
                // values. Keep the range count and spell out each destination.
                guard let first = Int(codes[0],radix:16), let last = Int(codes[1],radix:16),
                      last > first, last - first < 256, Int(code) + last - first <= 0xffff,
                      code <= 0x2fdf, Int(code) + last - first >= 0x2e80 else { return line }
                let values = (0...(last-first)).map { code + UInt16($0) }
                guard values.contains(where: {map[$0] != nil}) else { return line }
                let array = values.map { String(format:"<%04x>",map[$0] ?? $0) }.joined()
                return "<\(codes[0])><\(codes[1])>[\(array)]"
            }
            guard let han = map[code] else { return line }
            return String(line.dropLast(5)) + String(format:"%04x>",Int(han))
        }.joined(separator:"\n")
    }
}
