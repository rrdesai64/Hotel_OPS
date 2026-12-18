package com.hotel.ops.config;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ReadListener;
import jakarta.servlet.ServletException;
import jakarta.servlet.ServletInputStream;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletRequestWrapper;
import jakarta.servlet.http.HttpServletResponse;
import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStreamReader;
import java.nio.charset.Charset;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

/**
 * Runs before everything else for /api requests:
 * - adds defensive response headers (no MIME sniffing, no framing, no caching of guest data);
 * - rejects request bodies over {@link #MAX_BODY_BYTES} before they are read into memory.
 */
@Component
@Order(Ordered.HIGHEST_PRECEDENCE)
public class ApiHardeningFilter extends OncePerRequestFilter {

    /** Largest legitimate body (a guest with every field at its maximum) is under 2 KB. */
    public static final long MAX_BODY_BYTES = 64 * 1024;

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        return !request.getRequestURI().startsWith("/api/");
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        response.setHeader("X-Content-Type-Options", "nosniff");
        response.setHeader("X-Frame-Options", "DENY");
        response.setHeader("Referrer-Policy", "no-referrer");
        response.setHeader("Content-Security-Policy", "default-src 'none'; frame-ancestors 'none'");
        response.setHeader("Cache-Control", "no-store");

        long declared = request.getContentLengthLong();
        if (declared > MAX_BODY_BYTES) {
            writeTooLarge(request, response);
            return;
        }
        // Chunked or undeclared length: count bytes as they are read and stop at the limit.
        HttpServletRequest effective = declared < 0 ? new LimitedBodyRequest(request) : request;
        chain.doFilter(effective, response);
    }

    static void writeTooLarge(HttpServletRequest request, HttpServletResponse response) throws IOException {
        response.setStatus(HttpServletResponse.SC_REQUEST_ENTITY_TOO_LARGE);
        response.setContentType(MediaType.APPLICATION_JSON_VALUE);
        response.setCharacterEncoding(StandardCharsets.UTF_8.name());
        response.getWriter().write("{\"timestamp\":\"" + Instant.now() + "\",\"status\":413,"
                + "\"error\":\"Payload Too Large\",\"message\":\"Request body must be at most "
                + (MAX_BODY_BYTES / 1024) + " KB\",\"path\":\"" + request.getRequestURI().replace("\"", "")
                + "\",\"fieldErrors\":{}}");
    }

    /** Thrown when an undeclared-length body passes the limit; mapped to 413 by the exception handler. */
    public static class PayloadTooLargeException extends IOException {
        public PayloadTooLargeException() {
            super("Request body must be at most " + (MAX_BODY_BYTES / 1024) + " KB");
        }
    }

    private static final class LimitedBodyRequest extends HttpServletRequestWrapper {

        private ServletInputStream limited;

        LimitedBodyRequest(HttpServletRequest request) {
            super(request);
        }

        @Override
        public ServletInputStream getInputStream() throws IOException {
            if (limited == null) {
                ServletInputStream source = super.getInputStream();
                limited = new ServletInputStream() {
                    private long count;

                    @Override
                    public int read() throws IOException {
                        int b = source.read();
                        if (b != -1 && ++count > MAX_BODY_BYTES) {
                            throw new PayloadTooLargeException();
                        }
                        return b;
                    }

                    @Override
                    public int read(byte[] buf, int off, int len) throws IOException {
                        int n = source.read(buf, off, len);
                        if (n > 0 && (count += n) > MAX_BODY_BYTES) {
                            throw new PayloadTooLargeException();
                        }
                        return n;
                    }

                    @Override
                    public boolean isFinished() {
                        return source.isFinished();
                    }

                    @Override
                    public boolean isReady() {
                        return source.isReady();
                    }

                    @Override
                    public void setReadListener(ReadListener listener) {
                        source.setReadListener(listener);
                    }
                };
            }
            return limited;
        }

        @Override
        public BufferedReader getReader() throws IOException {
            String enc = getCharacterEncoding();
            Charset charset = enc == null ? StandardCharsets.UTF_8 : Charset.forName(enc);
            return new BufferedReader(new InputStreamReader(getInputStream(), charset));
        }
    }
}
