import { BookOpen, FileUp, Image as ImageIcon, Loader2, X } from 'lucide-react';
import { useRef, useState } from 'react';
import { useBookStore } from '../../store/useBookStore';
import { parseBookFile } from '../../utils/epubParser';

export function UploadModal() {
  const open = useBookStore((s) => s.uploadModalOpen);
  const setUploadModalOpen = useBookStore((s) => s.setUploadModalOpen);
  const setSearchModalOpen = useBookStore((s) => s.setSearchModalOpen);
  const setSearchQuery = useBookStore((s) => s.setSearchQuery);
  const addBook = useBookStore((s) => s.addBook);
  const openBook = useBookStore((s) => s.openBook);
  const pushToast = useBookStore((s) => s.pushToast);
  const phase = useBookStore((s) => s.phase);
  const fontScale = useBookStore((s) => s.settings.fontScale);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [loading, setLoading] = useState(false);
  const [statusLabel, setStatusLabel] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [uploadedId, setUploadedId] = useState<string | null>(null);
  const [uploadedTitle, setUploadedTitle] = useState('');
  const [uploadedMeta, setUploadedMeta] = useState('');
  const [uploadedCover, setUploadedCover] = useState<string | null>(null);

  if (!open) return null;

  const reset = () => {
    setError(null);
    setLoading(false);
    setStatusLabel('');
    setUploadedId(null);
    setUploadedTitle('');
    setUploadedMeta('');
    setUploadedCover(null);
  };

  const handleClose = () => {
    if (loading) return;
    reset();
    setUploadModalOpen(false);
  };

  const processFile = async (file: File) => {
    const lower = file.name.toLowerCase();
    if (
      !lower.endsWith('.epub') &&
      !lower.endsWith('.pdf') &&
      !lower.endsWith('.txt') &&
      !lower.endsWith('.md')
    ) {
      setError('Please select a valid .epub, .pdf, .txt, or .md file.');
      return;
    }

    setError(null);
    setLoading(true);
    setStatusLabel('Opening file…');
    try {
      const result = await parseBookFile(file, (label) => setStatusLabel(label), fontScale);
      const placedBook = addBook(result.book);
      setUploadedId(placedBook.id);
      setUploadedTitle(placedBook.title);
      setUploadedCover(placedBook.coverImageUrl ?? null);
      setUploadedMeta(
        `${placedBook.author} · ${result.chapterCount} chapter${
          result.chapterCount === 1 ? '' : 's'
        } · ${result.pageCount} pages`
      );
      pushToast(`Added “${placedBook.title}” to the bookshelf`, 'success');
    } catch (err) {
      console.error('EPUB parse failed:', err);
      setError(
        'Could not parse this file. Make sure it is a DRM-free .epub, .pdf, .txt, or .md file.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleReadNow = () => {
    if (!uploadedId) return;
    const id = uploadedId;
    handleClose();
    if (phase === 'shelf') {
      openBook(id);
    }
  };

  const handleFindCover = () => {
    if (!uploadedId) return;
    const id = uploadedId;
    const title = uploadedTitle;
    handleClose();
    setSearchQuery(title);
    setSearchModalOpen(true, id);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/20 p-4 backdrop-blur-sm"
      onClick={handleClose}
    >
      <div
        className="w-full max-w-md rounded-3xl border border-neutral-200/80 bg-white/95 p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-5 flex items-start justify-between">
          <div>
            <h2 className="font-display-serif text-2xl font-medium text-neutral-900">
              Upload a Book
            </h2>
            <p className="mt-0.5 text-xs text-neutral-500">
              Supports .epub, .pdf, .txt, and .md — saved locally in your browser via IndexedDB.
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close upload dialog"
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-neutral-400 transition hover:bg-neutral-100 hover:text-neutral-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {!uploadedId ? (
          <>
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragging(false);
                const file = e.dataTransfer.files?.[0];
                if (file) void processFile(file);
              }}
              onClick={() => !loading && fileInputRef.current?.click()}
              className={`flex cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed px-6 py-12 text-center transition ${
                dragging
                  ? 'border-amber-500 bg-amber-50/60'
                  : 'border-neutral-300 bg-neutral-50/70 hover:border-neutral-400 hover:bg-neutral-50'
              }`}
            >
              {loading ? (
                <>
                  <Loader2 className="mb-3 h-7 w-7 animate-spin text-amber-700" />
                  <p className="text-sm font-medium text-neutral-800">{statusLabel}</p>
                  <p className="mt-1 text-xs text-neutral-400">
                    Preparing canvas pages &amp; spine texture…
                  </p>
                </>
              ) : (
                <>
                  <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-white shadow-sm">
                    <FileUp className="h-5 w-5 text-neutral-700" strokeWidth={1.7} />
                  </div>
                  <p className="text-sm font-medium text-neutral-800">
                    Drop a <span className="font-semibold">.epub, .pdf, .txt, or .md</span> file here
                  </p>
                  <p className="mt-1 text-xs text-neutral-400">
                    or click to browse from your computer
                  </p>
                </>
              )}
              <input
                ref={fileInputRef}
                type="file"
                accept=".epub,.pdf,.txt,.md,application/epub+zip,application/pdf,text/plain,text/markdown"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void processFile(file);
                  e.target.value = '';
                }}
              />
            </div>

            {error && (
              <p className="mt-3 rounded-xl bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
                {error}
              </p>
            )}
          </>
        ) : (
          <div className="space-y-4">
            <div className="flex items-center gap-4 rounded-2xl border border-neutral-200/80 bg-neutral-50/70 p-4">
              {uploadedCover ? (
                <img
                  src={uploadedCover}
                  alt={uploadedTitle}
                  className="h-20 w-14 rounded-lg object-cover shadow-sm"
                />
              ) : (
                <div className="flex h-20 w-14 items-center justify-center rounded-lg bg-neutral-200 text-neutral-500">
                  <BookOpen className="h-5 w-5" />
                </div>
              )}
              <div className="min-w-0 flex-1">
                <p className="truncate font-display-serif text-lg font-medium text-neutral-900">
                  {uploadedTitle}
                </p>
                <p className="mt-0.5 text-xs text-neutral-500">{uploadedMeta}</p>
                <p className="mt-1.5 text-[11px] font-medium text-emerald-700">
                  Placed on your 3D bookshelf
                </p>
              </div>
            </div>

            <div className="flex flex-col gap-2 sm:flex-row">
              <button
                type="button"
                onClick={handleFindCover}
                className="flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-full border border-neutral-200 bg-white px-4 py-2.5 text-xs font-medium text-neutral-700 transition hover:bg-neutral-50"
              >
                <ImageIcon className="h-3.5 w-3.5" />
                <span>Search Web Cover</span>
              </button>
              <button
                type="button"
                onClick={handleReadNow}
                className="flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-full bg-neutral-900 px-4 py-2.5 text-xs font-medium text-white transition hover:bg-neutral-800"
              >
                <BookOpen className="h-3.5 w-3.5" />
                <span>{phase === 'shelf' ? 'Open & Read' : 'Done'}</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
