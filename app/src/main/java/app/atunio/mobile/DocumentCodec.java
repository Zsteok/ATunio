package app.atunio.mobile;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;

final class DocumentCodec {
    static final int MAX_BYTES = 2 * 1024 * 1024;

    private DocumentCodec() {}

    static String read(InputStream input) throws IOException {
        if (input == null) throw new IOException("Missing document");
        ByteArrayOutputStream bytes = new ByteArrayOutputStream();
        byte[] buffer = new byte[8192];
        int n;
        while ((n = input.read(buffer)) != -1) {
            if (n > MAX_BYTES - bytes.size()) throw new IOException("Backup too large");
            bytes.write(buffer, 0, n);
        }
        // Reject malformed UTF-8 instead of silently changing a name or a note.
        return StandardCharsets.UTF_8.newDecoder().decode(ByteBuffer.wrap(bytes.toByteArray())).toString();
    }

    static void write(OutputStream output, String content) throws IOException {
        if (output == null || content == null) throw new IOException("Missing document");
        output.write(content.getBytes(StandardCharsets.UTF_8));
    }
}
