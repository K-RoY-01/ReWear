import { useCallback, useRef, useState } from 'react';
import { ImagePlus, Loader2, RefreshCw, Trash2, UploadCloud } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/common/Button';
import { SafeImage } from '@/components/common/SafeImage';
import { config } from '@/constants/config';
import { ImageValidationError, uploadImage, validateImageFile } from '@/lib/images';
import { useToast } from '@/contexts/ToastContext';

export interface ImageUploadProps {
  value?: string | null;
  /**
   * `fileName` is the original file name. It is only a hint (some screens pass
   * it to the analyzer so the offline engine has something to reason about) and
   * callers may ignore it.
   */
  onChange: (url: string | null, fileName?: string) => void;
  /** Visual size of the dropzone. `lg` is used by the analyzer. */
  size?: 'md' | 'lg';
  label?: string;
  hint?: string;
  error?: string;
  aspect?: 'square' | 'portrait' | 'video';
  className?: string;
  id?: string;
}

/**
 * Drag-and-drop image picker with preview, replace and remove.
 * Validates type and size before uploading, and degrades to a labelled
 * placeholder if the resulting URL cannot be displayed.
 */
export function ImageUpload({
  value,
  onChange,
  size = 'md',
  label = 'Clothing photo',
  hint,
  error,
  aspect = 'portrait',
  className,
  id = 'image-upload',
}: ImageUploadProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const { error: toastError } = useToast();

  const handleFiles = useCallback(
    async (files: FileList | null) => {
      const file = files?.[0];
      if (!file) return;

      const validation = validateImageFile(file);
      if (validation) {
        setLocalError(validation);
        toastError('Image not accepted', validation);
        return;
      }

      setLocalError(null);
      setUploading(true);
      try {
        const result = await uploadImage(file);
        onChange(result.url, file.name);
      } catch (error) {
        const message =
          error instanceof ImageValidationError
            ? error.message
            : 'That image could not be processed. Please try a different file.';
        setLocalError(message);
        toastError('Upload failed', message);
      } finally {
        setUploading(false);
      }
    },
    [onChange, toastError],
  );

  const message = error ?? localError;
  const aspectClass = aspect === 'square' ? 'aspect-square' : aspect === 'video' ? 'aspect-video' : 'aspect-[4/5]';

  return (
    <div className={className}>
      <div className="mb-1.5 flex items-baseline justify-between">
        <label htmlFor={id} className="text-[0.8125rem] font-medium text-ink">
          {label}
        </label>
        {value && (
          <span className="text-2xs text-muted">
            {config.cloudinary.enabled ? 'Cloudinary' : 'Stored locally (demo)'}
          </span>
        )}
      </div>

      {value ? (
        <div className="relative overflow-hidden rounded-2xl border border-line bg-cream">
          <SafeImage
            src={value}
            alt="Selected clothing preview"
            wrapperClassName={cn('w-full', aspectClass)}
          />
          <div className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-2 bg-gradient-to-t from-forest-900/80 to-transparent p-3 pt-10">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => inputRef.current?.click()}
              className="border-white/30 bg-white/90 hover:bg-white"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden />
              Replace
            </Button>
            <Button
              type="button"
              variant="danger"
              size="sm"
              onClick={() => {
                onChange(null);
                setLocalError(null);
                if (inputRef.current) inputRef.current.value = '';
              }}
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden />
              Remove
            </Button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          onDragOver={(event) => {
            event.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(event) => {
            event.preventDefault();
            setDragging(false);
            void handleFiles(event.dataTransfer.files);
          }}
          className={cn(
            'flex w-full flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed px-5 text-center transition-all duration-200',
            size === 'lg' ? 'py-14' : cn('py-9', aspectClass),
            dragging
              ? 'border-forest bg-forest-50'
              : message
                ? 'border-[#D08E85] bg-[#FDF7F6] hover:bg-[#FBEDEB]'
                : 'border-line-strong bg-cream/60 hover:border-forest-300 hover:bg-forest-50/60',
          )}
          aria-describedby={`${id}-hint`}
        >
          <span
            className={cn(
              'grid place-items-center rounded-2xl',
              size === 'lg' ? 'h-14 w-14' : 'h-11 w-11',
              dragging ? 'bg-forest text-white' : 'bg-white text-forest shadow-soft',
            )}
            aria-hidden
          >
            {uploading ? (
              <Loader2 className={cn('animate-spin', size === 'lg' ? 'h-6 w-6' : 'h-5 w-5')} />
            ) : dragging ? (
              <UploadCloud className={size === 'lg' ? 'h-6 w-6' : 'h-5 w-5'} />
            ) : (
              <ImagePlus className={size === 'lg' ? 'h-6 w-6' : 'h-5 w-5'} />
            )}
          </span>
          <span className="text-[0.875rem] font-medium text-ink">
            {uploading ? 'Processing image…' : dragging ? 'Drop to upload' : 'Drag and drop a photo, or browse'}
          </span>
          <span id={`${id}-hint`} className="max-w-xs text-xs leading-relaxed text-muted">
            {hint ?? 'JPG, PNG, WebP or AVIF · up to 6 MB · a clear, flat lay works best'}
          </span>
        </button>
      )}

      <input
        ref={inputRef}
        id={id}
        type="file"
        accept={config.upload.acceptAttribute}
        className="sr-only"
        onChange={(event) => void handleFiles(event.target.files)}
      />

      {message ? (
        <p className="field-error" role="alert">
          {message}
        </p>
      ) : (
        <p className="field-hint">
          {value
            ? 'This image is used on your wardrobe card, outfits and any marketplace listing.'
            : 'Upload one clear photo. You can replace it at any time.'}
        </p>
      )}
    </div>
  );
}

/** Smaller multi-image picker used by the marketplace listing form. */
export function MultiImageUpload({
  values,
  onChange,
  max = config.upload.maxFiles,
  error,
}: {
  values: string[];
  onChange: (values: string[]) => void;
  max?: number;
  error?: string;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const { error: toastError } = useToast();

  const handleFiles = async (files: FileList | null) => {
    if (!files?.length) return;
    const remaining = max - values.length;
    if (remaining <= 0) {
      setLocalError(`You can add up to ${max} images.`);
      return;
    }
    setLocalError(null);
    setUploading(true);
    try {
      const next: string[] = [];
      for (const file of Array.from(files).slice(0, remaining)) {
        const validation = validateImageFile(file);
        if (validation) {
          setLocalError(validation);
          continue;
        }
        const result = await uploadImage(file);
        next.push(result.url);
      }
      if (next.length) onChange([...values, ...next]);
    } catch {
      const message = 'One or more images could not be processed.';
      setLocalError(message);
      toastError('Upload failed', message);
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  const message = error ?? localError;

  return (
    <div>
      <div className="mb-1.5 flex items-baseline justify-between">
        <span className="text-[0.8125rem] font-medium text-ink">Listing photos</span>
        <span className="text-2xs text-muted">
          {values.length}/{max}
        </span>
      </div>
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
        {values.map((url, index) => (
          <div key={`${url.slice(0, 24)}-${index}`} className="relative overflow-hidden rounded-xl border border-line">
            <SafeImage src={url} alt={`Listing photo ${index + 1}`} wrapperClassName="aspect-square w-full" />
            {index === 0 && (
              <span className="absolute left-1 top-1 rounded bg-white/90 px-1.5 py-0.5 text-[0.5625rem] font-semibold uppercase tracking-wide text-forest">
                Cover
              </span>
            )}
            <button
              type="button"
              onClick={() => onChange(values.filter((_, i) => i !== index))}
              className="absolute right-1 top-1 grid h-6 w-6 place-items-center rounded-full bg-white/95 text-[#B4453A] shadow-soft transition-colors hover:bg-white focus-ring"
              aria-label={`Remove photo ${index + 1}`}
            >
              <Trash2 className="h-3 w-3" aria-hidden />
            </button>
          </div>
        ))}

        {values.length < max && (
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            onDragOver={(event) => event.preventDefault()}
            onDrop={(event) => {
              event.preventDefault();
              void handleFiles(event.dataTransfer.files);
            }}
            className="flex aspect-square flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-line-strong bg-cream/60 text-muted transition-colors hover:border-forest-300 hover:bg-forest-50/60"
          >
            {uploading ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
            ) : (
              <ImagePlus className="h-4 w-4" aria-hidden />
            )}
            <span className="text-[0.625rem] font-medium">Add photo</span>
          </button>
        )}
      </div>
      <input
        ref={inputRef}
        type="file"
        accept={config.upload.acceptAttribute}
        multiple
        className="sr-only"
        onChange={(event) => void handleFiles(event.target.files)}
      />
      {message ? (
        <p className="field-error" role="alert">
          {message}
        </p>
      ) : (
        <p className="field-hint">The first photo is used as the cover image on your listing card.</p>
      )}
    </div>
  );
}
