package com.ghassanelgendy.lifeos;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.Map;

/** Minimal JSON HTTP helper for background workers. */
final class Http {
    static final class Response {
        final int code;
        final String body;
        Response(int code, String body) { this.code = code; this.body = body; }
        boolean ok() { return code >= 200 && code < 300; }
    }

    private Http() {}

    static Response getJson(String endpoint, Map<String, String> headers) throws Exception {
        return requestJson("GET", endpoint, headers, null);
    }

    static Response postJson(String endpoint, Map<String, String> headers, String body) throws Exception {
        return requestJson("POST", endpoint, headers, body);
    }

    static Response patchJson(String endpoint, Map<String, String> headers, String body) throws Exception {
        return requestJson("PATCH", endpoint, headers, body);
    }

    private static Response requestJson(String method, String endpoint, Map<String, String> headers, String body) throws Exception {
        HttpURLConnection conn = null;
        try {
            conn = (HttpURLConnection) new URL(endpoint).openConnection();
            conn.setRequestMethod(method);
            conn.setRequestProperty("Accept", "application/json");
            if (body != null) {
                conn.setRequestProperty("Content-Type", "application/json; charset=UTF-8");
            }
            for (Map.Entry<String, String> h : headers.entrySet()) {
                conn.setRequestProperty(h.getKey(), h.getValue());
            }
            conn.setConnectTimeout(15000);
            conn.setReadTimeout(30000);
            if (body != null) {
                conn.setDoOutput(true);
                try (OutputStream os = conn.getOutputStream()) {
                    os.write(body.getBytes(StandardCharsets.UTF_8));
                }
            }
            int code = conn.getResponseCode();
            InputStream in = code >= 400 ? conn.getErrorStream() : conn.getInputStream();
            return new Response(code, read(in));
        } finally {
            if (conn != null) conn.disconnect();
        }
    }

    private static String read(InputStream in) throws Exception {
        if (in == null) return "";
        try (InputStream is = in) {
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] buf = new byte[4096];
            int n;
            while ((n = is.read(buf)) > 0) out.write(buf, 0, n);
            return out.toString("UTF-8");
        }
    }
}
