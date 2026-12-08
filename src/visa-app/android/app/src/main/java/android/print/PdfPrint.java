package android.print;

import android.os.CancellationSignal;
import android.os.ParcelFileDescriptor;

import java.io.File;

/**
 * Writes a WebView's print output straight to a PDF file, without the system print dialog.
 * Lives in android.print because the layout/write callbacks have package-private constructors.
 * If this ever fails on a phone, the caller falls back to the normal print dialog.
 */
public class PdfPrint {
    public interface Done { void ok(File f); void fail(String why); }

    public static void write(final PrintDocumentAdapter a, PrintAttributes attrs, final File out, final Done d) {
        try {
            a.onStart();
            a.onLayout(null, attrs, null, new PrintDocumentAdapter.LayoutResultCallback() {
                @Override public void onLayoutFinished(PrintDocumentInfo info, boolean changed) {
                    try {
                        final ParcelFileDescriptor pfd = ParcelFileDescriptor.open(out,
                                ParcelFileDescriptor.MODE_CREATE | ParcelFileDescriptor.MODE_TRUNCATE | ParcelFileDescriptor.MODE_READ_WRITE);
                        a.onWrite(new PageRange[]{PageRange.ALL_PAGES}, pfd, new CancellationSignal(), new PrintDocumentAdapter.WriteResultCallback() {
                            @Override public void onWriteFinished(PageRange[] pages) {
                                try { pfd.close(); } catch (Exception ignored) { }
                                try { a.onFinish(); } catch (Exception ignored) { }
                                d.ok(out);
                            }
                            @Override public void onWriteFailed(CharSequence error) {
                                try { pfd.close(); } catch (Exception ignored) { }
                                d.fail(String.valueOf(error));
                            }
                        });
                    } catch (Throwable e) { d.fail(String.valueOf(e)); }
                }
                @Override public void onLayoutFailed(CharSequence error) { d.fail(String.valueOf(error)); }
            }, null);
        } catch (Throwable e) { d.fail(String.valueOf(e)); }
    }
}
