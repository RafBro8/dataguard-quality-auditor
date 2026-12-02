import { useId, useRef, useState, type DragEvent } from "react";
import { ClipboardPaste, FileSpreadsheet, Lock, Upload } from "lucide-react";
import { ACCEPT, vetFiles } from "../lib/upload";

/**
 * Drop data files (or several) and check them: CSV, Excel, JSON or SQLite.
 * Or paste cells copied straight from a spreadsheet.
 *
 * "Upload" is deliberately not the word used: nothing is uploaded. The file
 * is read by the browser and checked on this computer, which is the whole
 * point of running the engine here, so the copy says so where the file goes.
 */
export function UploadCard({ onFiles }: { onFiles: (files: File[]) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const hintId = useId();
  const pasteId = useId();
  const [dragging, setDragging] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [pasting, setPasting] = useState(false);
  const [pasted, setPasted] = useState("");

  const take = (list: FileList | File[] | null) => {
    const vetted = vetFiles(Array.from(list ?? []));
    if (vetted.ok) {
      setProblem(null);
      onFiles(vetted.files);
    } else {
      setProblem(vetted.message);
    }
  };

  /**
   * Cells copied from Excel, Google Sheets or Numbers arrive as tab-separated
   * text, which the engine already reads, so pasting is just a file that
   * never existed on disk.
   */
  const checkPasted = () => {
    const lines = pasted.split(/\r?\n/).filter((line) => line.trim());
    if (lines.length < 2) {
      setProblem("Paste the header row and at least one row of data, copied straight from your spreadsheet.");
      return;
    }
    take([new File([pasted], "pasted-data.txt", { type: "text/plain" })]);
  };

  const onDrop = (event: DragEvent) => {
    event.preventDefault();
    setDragging(false);
    take(event.dataTransfer.files);
  };

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={onDrop}
      className={`relative rounded-3xl border-2 border-dashed px-6 py-10 text-center transition sm:px-10 ${
        dragging ? "border-teal-500 bg-teal-50/80" : "border-slate-300 bg-white/70 hover:border-teal-400"
      }`}
    >
      <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-linear-to-br from-teal-500 to-cyan-600 text-white shadow-lg shadow-teal-700/20">
        <FileSpreadsheet className="h-6 w-6" aria-hidden="true" />
      </span>
      {/* Touch screens can't drag a file in, so they're asked to choose one instead. */}
      <h3 className="mt-4 text-lg font-semibold">
        {dragging ? (
          "Drop it to check it"
        ) : (
          <>
            <span className="pointer-coarse:hidden">Drop your data file here</span>
            <span className="hidden pointer-coarse:inline">Choose your data file</span>
          </>
        )}
      </h3>
      <p id={hintId} className="mx-auto mt-1.5 max-w-md text-sm leading-relaxed text-slate-600">
        CSV, Excel, JSON or a SQLite database: customer lists, product lists, inventory, orders. Several files at once is fine, and
        every sheet or table is checked. Saved rules from an earlier check? Add the .yml along with your data.
      </p>

      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
        <button
          type="button"
          onClick={() => input.current?.click()}
          aria-describedby={hintId}
          className="inline-flex items-center gap-2 rounded-xl bg-linear-to-b from-teal-600 to-teal-700 px-5 py-2.5 text-sm font-semibold text-white shadow-md shadow-teal-700/20 transition hover:shadow-lg hover:shadow-teal-700/30"
        >
          <Upload className="h-4 w-4" aria-hidden="true" />
          Choose files
        </button>
        <button
          type="button"
          onClick={() => setPasting((p) => !p)}
          aria-expanded={pasting}
          aria-controls={pasteId}
          className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-2.5 text-sm font-semibold text-teal-800 ring-1 ring-teal-200 transition hover:bg-teal-50"
        >
          <ClipboardPaste className="h-4 w-4" aria-hidden="true" />
          Paste cells instead
        </button>
      </div>
      <input
        ref={input}
        type="file"
        accept={ACCEPT}
        multiple
        className="sr-only"
        tabIndex={-1}
        aria-label="Choose files to check"
        onChange={(e) => {
          take(e.target.files);
          e.target.value = ""; // so choosing the same file again still triggers
        }}
      />

      {pasting && (
        <div id={pasteId} className="mx-auto mt-5 max-w-xl text-left">
          <label htmlFor={`${pasteId}-text`} className="text-sm font-medium text-slate-700">
            Paste cells from a spreadsheet
          </label>
          <p className="mt-0.5 text-xs text-slate-500">Select the cells in Excel or Google Sheets, header row included, copy, and paste here.</p>
          <textarea
            id={`${pasteId}-text`}
            value={pasted}
            onChange={(e) => setPasted(e.target.value)}
            rows={7}
            spellCheck={false}
            placeholder={"Customer ID\tName\tEmail\nC-001\tAna\tana@example.com"}
            className="mt-2 w-full rounded-xl bg-white p-3 font-mono text-[13px] ring-1 ring-slate-200 outline-none focus:ring-2 focus:ring-teal-600"
          />
          <button
            type="button"
            onClick={checkPasted}
            className="mt-2 inline-flex items-center gap-2 rounded-xl bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800"
          >
            Check pasted data
          </button>
        </div>
      )}

      {problem && (
        <p role="alert" className="mx-auto mt-4 max-w-md rounded-xl bg-amber-50 px-4 py-2.5 text-sm text-amber-900 ring-1 ring-amber-200">
          {problem}
        </p>
      )}

      <p className="mt-5 text-xs text-slate-500">
        <Lock className="mr-1 inline h-3 w-3 -translate-y-px" aria-hidden="true" />
        Checked on this computer. Your data is never uploaded anywhere.
      </p>
    </div>
  );
}
