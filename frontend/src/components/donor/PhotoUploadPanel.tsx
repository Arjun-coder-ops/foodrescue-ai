import { useEffect, useRef, useState, type ChangeEvent } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ImagePlus,
  Loader2,
  RefreshCw,
  Trash2,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { useDonorApi } from "@/hooks/useDonorApi";
import {
  formatDonorApiError,
  validateListingImageFile,
  type DonorApiClient,
  type ImageUploadStage,
} from "@/services/donor-api";
import { MAX_IMAGES_PER_LISTING } from "@/types/donor";

export interface DonorPhotoUploadItem {
  localId: string;
  fileName: string;
  previewUrl: string | null;
  objectKey: string | null;
  status: ImageUploadStage;
  progress: number;
  errorMessage?: string;
  file?: File;
}

export interface PhotoUploadPanelProps {
  readonly items: DonorPhotoUploadItem[];
  readonly onItemsChange: React.Dispatch<
    React.SetStateAction<DonorPhotoUploadItem[]>
  >;
  readonly donorApi?: DonorApiClient;
  readonly disabled?: boolean;
  readonly title?: string;
  readonly description?: string;
}

function createLocalId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `photo-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function createPreviewUrl(file: File): string | null {
  if (
    typeof URL !== "undefined" &&
    typeof URL.createObjectURL === "function"
  ) {
    return URL.createObjectURL(file);
  }
  return null;
}

function revokePreviewUrl(url: string | null): void {
  if (
    url &&
    url.startsWith("blob:") &&
    typeof URL !== "undefined" &&
    typeof URL.revokeObjectURL === "function"
  ) {
    URL.revokeObjectURL(url);
  }
}

/**
 * Direct-to-S3 food photograph uploader using backend presigned PUT URLs.
 * Supports up to 5 JPEG, PNG, or WebP images (max 5 MB each).
 */
export function PhotoUploadPanel({
  items,
  onItemsChange,
  donorApi: donorApiProp,
  disabled = false,
  title = "Surplus Food Photographs",
  description = "Upload up to 5 photographs directly to secure storage (JPEG, PNG, or WebP, max 5 MB each).",
}: PhotoUploadPanelProps) {
  const defaultDonorApi = useDonorApi();
  const donorApi = donorApiProp ?? defaultDonorApi;
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [selectionError, setSelectionError] = useState<string | null>(null);
  const latestItemsRef = useRef(items);

  useEffect(() => {
    latestItemsRef.current = items;
  }, [items]);

  useEffect(() => {
    return () => {
      for (const item of latestItemsRef.current) {
        revokePreviewUrl(item.previewUrl);
      }
    };
  }, []);

  const uploadSingleFile = async (localId: string, file: File) => {
    try {
      const uploaded = await donorApi.uploadListingImage({
        file,
        onStageChange: (stage, progress) => {
          onItemsChange((prev) =>
            prev.map((item) =>
              item.localId === localId
                ? {
                    ...item,
                    status: stage,
                    progress,
                    errorMessage: undefined,
                  }
                : item
            )
          );
        },
      });

      onItemsChange((prev) =>
        prev.map((item) =>
          item.localId === localId
            ? {
                ...item,
                status: "uploaded",
                progress: 100,
                objectKey: uploaded.objectKey,
                errorMessage: undefined,
              }
            : item
        )
      );
    } catch (error: unknown) {
      const message = formatDonorApiError(error);
      onItemsChange((prev) =>
        prev.map((item) =>
          item.localId === localId
            ? {
                ...item,
                status: "error",
                progress: 0,
                objectKey: null,
                errorMessage: message,
              }
            : item
        )
      );
    }
  };

  const handleFilesSelected = (event: ChangeEvent<HTMLInputElement>) => {
    const selectedFiles = Array.from(event.target.files ?? []);
    event.target.value = "";
    if (selectedFiles.length === 0) return;

    const remainingSlots = MAX_IMAGES_PER_LISTING - items.length;
    if (remainingSlots <= 0) {
      setSelectionError(
        `Maximum of ${MAX_IMAGES_PER_LISTING} photographs per listing reached.`
      );
      return;
    }

    const acceptedFiles = selectedFiles.slice(0, remainingSlots);
    const errors: string[] = [];
    if (selectedFiles.length > remainingSlots) {
      errors.push(
        `Only ${remainingSlots} additional ${remainingSlots === 1 ? "photo" : "photos"} allowed (max ${MAX_IMAGES_PER_LISTING}).`
      );
    }

    const newItems: DonorPhotoUploadItem[] = [];
    for (const file of acceptedFiles) {
      const err = validateListingImageFile(file);
      if (err) {
        errors.push(`${file.name}: ${err}`);
        continue;
      }

      const localId = createLocalId();
      newItems.push({
        localId,
        fileName: file.name,
        previewUrl: createPreviewUrl(file),
        objectKey: null,
        status: "requesting_url",
        progress: 15,
        file,
      });
    }

    setSelectionError(errors.length > 0 ? errors.join(" ") : null);
    if (newItems.length === 0) return;

    onItemsChange((prev) => [...prev, ...newItems]);
    for (const item of newItems) {
      if (item.file) {
        void uploadSingleFile(item.localId, item.file);
      }
    }
  };

  const handleRemove = (localId: string) => {
    setSelectionError(null);
    onItemsChange((prev) => {
      const target = prev.find((item) => item.localId === localId);
      if (target) {
        revokePreviewUrl(target.previewUrl);
      }
      return prev.filter((item) => item.localId !== localId);
    });
  };

  const handleRetry = (item: DonorPhotoUploadItem) => {
    if (!item.file) return;
    setSelectionError(null);
    onItemsChange((prev) =>
      prev.map((entry) =>
        entry.localId === item.localId
          ? {
              ...entry,
              status: "requesting_url",
              progress: 15,
              errorMessage: undefined,
            }
          : entry
      )
    );
    void uploadSingleFile(item.localId, item.file);
  };

  const remaining = MAX_IMAGES_PER_LISTING - items.length;

  return (
    <Card>
      <CardHeader className="gap-2 border-b border-border pb-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-2 text-base">
            <ImagePlus className="h-4 w-4 text-forest" aria-hidden="true" />
            <span>{title}</span>
          </CardTitle>
          <Badge variant="outline">
            {items.length}/{MAX_IMAGES_PER_LISTING} uploaded · JPEG, PNG, WebP
            (max 5 MB)
          </Badge>
        </div>
        <CardDescription>{description}</CardDescription>
      </CardHeader>

      <CardContent className="space-y-4 pt-5">
        <Input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          multiple
          disabled={disabled || remaining <= 0}
          className="sr-only"
          aria-label="Upload food photograph"
          onChange={handleFilesSelected}
        />

        {items.length > 0 ? (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((item) => (
              <div
                key={item.localId}
                className="flex flex-col justify-between gap-2.5 rounded-lg border border-border bg-muted/25 p-3"
              >
                <div className="space-y-2">
                  {item.previewUrl ? (
                    <div className="overflow-hidden rounded-md border border-border bg-background">
                      <img
                        src={item.previewUrl}
                        alt={item.fileName}
                        className="aspect-[16/10] w-full object-cover"
                      />
                    </div>
                  ) : null}

                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-xs font-medium text-foreground">
                      {item.fileName}
                    </span>
                    {item.status === "uploaded" ? (
                      <Badge variant="success">
                        <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                        <span>Uploaded</span>
                      </Badge>
                    ) : item.status === "error" ? (
                      <Badge variant="destructive">
                        <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                        <span>Failed</span>
                      </Badge>
                    ) : (
                      <Badge variant="secondary">
                        <Loader2
                          className="h-3 w-3 animate-spin"
                          aria-hidden="true"
                        />
                        <span>
                          {item.status === "requesting_url"
                            ? "Signing"
                            : "Uploading"}
                        </span>
                      </Badge>
                    )}
                  </div>

                  {item.status === "requesting_url" ||
                  item.status === "uploading" ? (
                    <Progress
                      value={item.progress}
                      aria-label={`Upload progress for ${item.fileName}`}
                    />
                  ) : null}

                  {item.errorMessage ? (
                    <p
                      className="text-xs font-medium text-destructive"
                      role="alert"
                    >
                      {item.errorMessage}
                    </p>
                  ) : null}
                </div>

                <div className="flex items-center justify-end gap-2">
                  {item.status === "error" && item.file ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={disabled}
                      onClick={() => handleRetry(item)}
                    >
                      <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Retry</span>
                    </Button>
                  ) : null}
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    disabled={disabled}
                    onClick={() => handleRemove(item.localId)}
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Remove</span>
                  </Button>
                </div>
              </div>
            ))}
          </div>
        ) : null}

        <div className="flex flex-col items-center justify-center gap-3 rounded-lg border border-dashed border-border bg-muted/20 p-5 text-center">
          <ImagePlus
            className="h-7 w-7 text-muted-foreground"
            aria-hidden="true"
          />
          <div className="space-y-1">
            <p className="text-sm font-medium text-foreground">
              {remaining > 0
                ? "Add food batch photographs"
                : "Maximum photographs attached"}
            </p>
            <p className="text-xs text-muted-foreground">
              Files upload directly to private S3 storage via short-lived
              presigned URLs before listing submission.
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={disabled || remaining <= 0}
            onClick={() => inputRef.current?.click()}
          >
            {items.length > 0 ? "Add another photograph" : "Choose photograph"}
          </Button>
        </div>

        {selectionError ? (
          <p className="text-xs font-medium text-destructive" role="alert">
            {selectionError}
          </p>
        ) : null}
      </CardContent>
    </Card>
  );
}
