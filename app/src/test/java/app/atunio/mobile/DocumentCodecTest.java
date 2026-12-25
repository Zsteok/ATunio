package app.atunio.mobile;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.util.Arrays;
import org.junit.Test;
import static org.junit.Assert.*;

public class DocumentCodecTest {
    @Test public void utf8RoundTripPreservesUnicodeAndLineBreaks() throws Exception {
        String raw = "\uFEFF{\"note\":\"中文 / 日本語 / ☀️ / 👩🏾‍💻\"}\r\n";
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        DocumentCodec.write(out, raw);
        assertEquals(raw, DocumentCodec.read(new ByteArrayInputStream(out.toByteArray())));
    }

    @Test public void readsExactlyTwoMiBAndRejectsOneExtraByte() throws Exception {
        byte[] data = new byte[DocumentCodec.MAX_BYTES + 1];
        Arrays.fill(data, (byte) 65);
        assertEquals(DocumentCodec.MAX_BYTES,
                DocumentCodec.read(new ByteArrayInputStream(data, 0, DocumentCodec.MAX_BYTES)).length());
        assertThrows(IOException.class, () -> DocumentCodec.read(new ByteArrayInputStream(data)));
    }

    @Test public void rejectsTruncatedUnicode() {
        assertThrows(IOException.class, () -> DocumentCodec.read(
                new ByteArrayInputStream(new byte[]{(byte) 0xf0, (byte) 0x9f})));
    }

    @Test public void missingStreamsOrDataDoNotWrite() {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        assertThrows(IOException.class, () -> DocumentCodec.read(null));
        assertThrows(IOException.class, () -> DocumentCodec.write(null, "backup"));
        assertThrows(IOException.class, () -> DocumentCodec.write(out, null));
        assertEquals(0, out.size());
    }
}
