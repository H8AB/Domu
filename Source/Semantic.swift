import Foundation
import NaturalLanguage

// Uses only embeddings already present in the OS. Text and vectors remain in memory.
enum Semantic {
    static let queue=DispatchQueue(label:"local.domu.semantic",qos:.userInitiated)
    private static let chinese=NLEmbedding.sentenceEmbedding(for:.simplifiedChinese)
    private static let english=NLEmbedding.sentenceEmbedding(for:.english)
    static func analyse(_ job:[String:Any]) -> [String:Any] {
        let token=job["token"] as? String ?? ""
        let query=job["query"] as? String ?? ""
        let input=Array((job["texts"] as? [String] ?? []).prefix(500))
        let summary=job["mode"] as? String == "summary"
        let sample=summary ? input.prefix(8).joined(separator:" "):query
        let isChinese=sample.unicodeScalars.contains{(0x3400...0x9fff).contains($0.value)}
        guard let model=isChinese ? chinese:english else{return ["token":token,"error":L("系统没有对应语言的离线语义模型。")]}
        func vector(_ text:String)->[Double]?{
            guard let raw=model.vector(for:String(text.prefix(300))) else{return nil}
            let norm=sqrt(raw.reduce(0.0){$0+$1*$1})
            guard norm>0 else{return nil}
            return raw.map{$0/norm}
        }
        func dot(_ a:[Double],_ b:[Double])->Double {
            var out=0.0
            for i in 0..<a.count {out+=a[i]*b[i]}
            return out
        }
        var rows=[(Int,[Double])]()
        for (i,text) in input.enumerated(){
            if let v=vector(text){rows.append((i,v))}
        }
        guard !rows.isEmpty else{return ["token":token,"error":L("没有可分析的文字。")]}
        var center=[Double](repeating:0,count:model.dimension)
        if summary {
            for (_,v) in rows {for k in 0..<center.count {center[k]+=v[k]}}
            let length=max(0.000001,sqrt(dot(center,center)))
            center=center.map{$0/length}
        } else if let v=vector(query){center=v}
        else{return ["token":token,"error":L("请提供更具体的检索内容。")]}
        // Maximal marginal relevance balances coverage and redundancy for extractive summaries.
        var results=[[String:Any]](),selected=[[Double]]()
        let limit=summary ? min(5,max(1,Int(ceil(sqrt(Double(rows.count)))))):10
        while !rows.isEmpty && results.count<limit {
            var best=0,score = -Double.infinity
            for (idx,pair) in rows.enumerated(){
                let relevance=dot(center,pair.1)
                let penalty=summary ? (selected.map{dot($0,pair.1)}.max() ?? 0)*0.52:0
                if relevance-penalty>score {score=relevance-penalty;best=idx}
            }
            let (idx,v)=rows.remove(at:best)
            results.append(["index":idx,"score":dot(center,v)])
            selected.append(v)
        }
        return ["token":token,"items":results,"language":isChinese ? L("中文"):L("英文"),"count":input.count]
    }
}
