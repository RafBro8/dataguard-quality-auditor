import { useId, useRef, useState, type DragEvent } from "react";
import { FileSpreadsheet, Lock, Upload } from "lucide-react";
import { ACCEPT, vetFiles } from "../lib/upload";

/**
 * Drop a CSV or Excel file (or several) and check it.
 *
 * "Upload" is deliberately not the word used: nothing is uploaded. The file
 * is read by the browser and checked on this computer, which is the whole
 * point of running the engine here, so the copy says so where the file goes.
 */
export function UploadCard({ onFiles }: { onFiles: (files: File[]) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const hintId = useId();
  const [dragging, setDragging] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const take = (list: FileList | null) => {
    const vetted = vetFiles(Array.from(list ?? []));
    if (vetted.ok) {
      setProblem(null);
      onFiles(vetted.files);
    } else {
      setProblem(vetted.message);
    }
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
            <span className="pointer-coarse:hidden">Drop your CSV or Excel file here</span>
            <span className="hidden pointer-coarse:inline">Choose your CSV or Excel file</span>
          </>
        )}
      </h3>
      <p id={hintId} className="mx-auto mt-1.5 max-w-md text-sm leading-relaxed text-slate-600">
        Customer lists, product lists, inventory, orders. Several files at once is fine, and every sheet of a workbook is checked. Saved
        rules from an earlier check? Add the .yml along with your data.
      </p>

      <button
        type="button"
        onClick={() => input.current?.click()}
        aria-describedby={hintId}
        className="mt-6 inline-flex items-center gap-2 rounded-xl bg-linear-to-b from-teal-600 to-teal-700 px-5 py-2.5 text-sm font-semibold text-white shadow-md shadow-teal-700/20 transition hover:shadow-lg hover:shadow-teal-700/30"
      >
        <Upload className="h-4 w-4" aria-hidden="true" />
        Choose files
      </button>
      <input
        ref={input}
        type="file"
        accept={ACCEPT}
        multiple
        className="sr-only"
        tabIndex={-1}
        aria-label="Choose CSV or Excel files to check"
        onChange={(e) => {
          take(e.target.files);
          e.target.value = ""; // so choosing the same file again still triggers
        }}
      />

      {problem && (
        <p role="alert" className="mx-auto mt-4 max-w-md rounded-xl bg-amber-50 px-4 py-2.5 text-sm text-amber-900 ring-1 ring-amber-200">
          {problem}
        </p>
      )}

      <p className="mt-5 text-xs text-slate-500">
        <Lock className="mr-1 inline h-3 w-3 -translate-y-px" aria-hidden="true" />
        Checked on this computer. Your file is never uploaded anywhere.
      </p>
    </div>
  );
}
