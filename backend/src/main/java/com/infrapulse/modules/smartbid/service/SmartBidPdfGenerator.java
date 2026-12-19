package com.infrapulse.modules.smartbid.service;

import org.springframework.stereotype.Component;

import java.io.ByteArrayOutputStream;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;

/**
 * Pure-Java minimal compliant PDF 1.4 generator for SmartBid award summaries
 * and immutable bid submission acknowledgement receipts.
 */
@Component
public class SmartBidPdfGenerator {

    public byte[] generateSummaryPdf(String title, List<String> lines) {
        StringBuilder streamContent = new StringBuilder();
        streamContent.append("BT\n");
        streamContent.append("/F1 14 Tf\n");
        streamContent.append("48 770 Td\n");
        streamContent.append("(").append(escapePdfText(title)).append(") Tj\n");
        streamContent.append("/F1 10 Tf\n");
        streamContent.append("0 -24 Td\n");

        int renderedLines = 0;
        for (String line : lines) {
            if (renderedLines >= 42) {
                break;
            }
            for (String wrapped : wrapLine(line == null ? "" : line, 88)) {
                if (renderedLines >= 42) {
                    break;
                }
                streamContent.append("(").append(escapePdfText(wrapped)).append(") Tj\n");
                streamContent.append("0 -15 Td\n");
                renderedLines++;
            }
        }
        streamContent.append("ET\n");

        byte[] contentBytes = streamContent.toString().getBytes(StandardCharsets.ISO_8859_1);
        List<String> objects = List.of(
            "1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n",
            "2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n",
            "3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>\nendobj\n",
            "4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n",
            "5 0 obj\n<< /Length " + contentBytes.length + " >>\nstream\n" + streamContent + "endstream\nendobj\n"
        );

        ByteArrayOutputStream baos = new ByteArrayOutputStream();
        try {
            baos.write("%PDF-1.4\n".getBytes(StandardCharsets.ISO_8859_1));
            List<Integer> offsets = new ArrayList<>();
            for (String obj : objects) {
                offsets.add(baos.size());
                baos.write(obj.getBytes(StandardCharsets.ISO_8859_1));
            }
            int xrefStart = baos.size();
            StringBuilder xref = new StringBuilder();
            xref.append("xref\n");
            xref.append("0 ").append(objects.size() + 1).append("\n");
            xref.append("0000000000 65535 f \n");
            for (Integer offset : offsets) {
                xref.append(String.format("%010d 00000 n \n", offset));
            }
            xref.append("trailer\n");
            xref.append("<< /Size ").append(objects.size() + 1).append(" /Root 1 0 R >>\n");
            xref.append("startxref\n").append(xrefStart).append("\n%%EOF\n");
            baos.write(xref.toString().getBytes(StandardCharsets.ISO_8859_1));
            return baos.toByteArray();
        } catch (Exception e) {
            throw new IllegalStateException("Failed to generate SmartBid PDF summary", e);
        }
    }

    private List<String> wrapLine(String input, int maxLen) {
        List<String> out = new ArrayList<>();
        if (input.isEmpty()) {
            out.add(" ");
            return out;
        }
        String remaining = input.replace("\r", " ").replace("\n", " ");
        while (remaining.length() > maxLen) {
            int split = remaining.lastIndexOf(' ', maxLen);
            if (split <= 0) split = maxLen;
            out.add(remaining.substring(0, split).trim());
            remaining = remaining.substring(split).trim();
        }
        if (!remaining.isEmpty()) {
            out.add(remaining);
        }
        return out;
    }

    private String escapePdfText(String raw) {
        String ascii = raw.replace("₹", "INR ").replace("—", "-").replaceAll("[^\\x20-\\x7E]", " ");
        return ascii.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)");
    }
}
