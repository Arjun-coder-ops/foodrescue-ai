import { useRef, useState, type ChangeEvent } from "react";
import { ImagePlus, RefreshCw, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_BYTES = 5 * 1024 * 1024;

export interface PhotoUploadPanelProps {
  readonly imageUrl: string | null;
  readonly fileName: string | null;
  readonly onChange: (imageUrl: string | null, fileName: string | null) => void;
}

/**
 * Validated food photograph uploader supporting preview, replacement, and removal.
 */
export function PhotoUploadPanel({
  imageUrl,
  fileName,
  onChange,
}: PhotoUploadPanelProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleFile = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!ALLOWED_TYPES.includes(file.type)) {
      setError("Unsupported file type. Upload a JPG, PNG, or WebP photograph.");
      return;
    }
    if (file.size > MAX_BYTES) {
      setError("Image exceeds 5 MB limit. Choose a smaller photograph.");
      return;
    }

    setError(null);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        onChange(reader.result, file.name);
      }
    };
    reader.readAsDataURL(file);
    event.target.value = "";
  };

  return (
    <Card>
      <CardHeader className="gap-2 border-b border-border pb-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-2 text-base">
            <ImagePlus className="h-4 w-4 text-forest" aria-hidden="true" />
            <span>Method 2: Food Photograph Upload</span>
          </CardTitle>
          <Badge variant="outline">JPG, PNG, WebP (max 5 MB)</Badge>
        </div>
        <CardDescription>
          Attach a clear tray photograph for NGO visual confirmation before
          dispatch.
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-4 pt-5">
        <Input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="sr-only"
          aria-label="Upload food photograph"
          onChange={handleFile}
        />

        {imageUrl ? (
          <div className="space-y-3">
            <div className="overflow-hidden rounded-lg border border-border bg-muted/30">
              <img
                src={imageUrl}
                alt="Surplus food batch preview"
                className="aspect-[16/9] max-h-64 w-full object-cover"
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs text-muted-foreground">
                {fileName ?? "Attached food image"}
              </span>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => inputRef.current?.click()}
                >
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Replace image</span>
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    setError(null);
                    onChange(null, null);
                  }}
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Remove</span>
                </Button>
              </div>
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center gap-3 rounded-lg border border-dashed border-border bg-muted/25 p-6 text-center">
            <ImagePlus
              className="h-8 w-8 text-muted-foreground"
              aria-hidden="true"
            />
            <div className="space-y-1">
              <p className="text-sm font-medium text-foreground">
                Upload surplus tray photograph
              </p>
              <p className="text-xs text-muted-foreground">
                Validated locally in browser (Amazon S3 pre-signed URL boundary)
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => inputRef.current?.click()}
            >
              Choose photograph
            </Button>
          </div>
        )}

        {error ? (
          <p className="text-xs font-medium text-destructive" role="alert">
            {error}
          </p>
        ) : null}
      </CardContent>
    </Card>
  );
}
