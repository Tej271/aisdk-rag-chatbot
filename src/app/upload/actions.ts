"use server"
// import "pdf-parse/worker";
// import {PDFParse} from "pdf-parse"
import {db} from "@/lib/db-config";
import { documents } from "@/lib/db-schema";
import { generateEmbeddings } from "@/lib/embeddings";
import { chunkcontent } from "@/lib/chunking";
import { success } from "zod/v4";



export async function processPdfFile(formData: FormData){
     await import("pdf-parse/worker");
     const { PDFParse } = await import("pdf-parse");

    try{
        const file = formData.get("pdf") as File;
        const bytes = await file.arrayBuffer();
        const uint8Array = new Uint8Array(bytes);
        const data = new PDFParse(uint8Array);
        const result = await data.getText();

        if(!result.text || result.text.trim().length === 0){
            return {
                success: false,
                error: "No text found in PDF"
            }
        }

        const chunks = await chunkcontent(result.text);
        const embeddings = await generateEmbeddings(chunks);

        const records = chunks.map((chunk, index) => ({
            content: chunk,
            embedding: embeddings[index]
        }));

        await db.insert(documents).values(records);

        return {
            success: true,
            message: `Created ${records.length} searchable chunks`,
        }

    }catch(error){
        console.log("PDF processing error:", error);
        return {
            success: false,
            error: "Failed to process PDF"
        }
    }
}