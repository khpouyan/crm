"use client";

import { ExternalLink, FileText, Image as ImageIcon } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { formatJalali } from "@/lib/localization/jalali";

export interface ClinicAttachmentItem {
  id: string;
  title: string;
  fileUrl: string;
  fileType: string | null;
  createdAtIso: string;
}

function isImageAttachment(fileType: string | null, fileUrl: string): boolean {
  if (fileType?.toLowerCase().startsWith("image/")) return true;
  return /\.(png|jpe?g|webp|gif|avif)(\?.*)?$/i.test(fileUrl);
}

export function ClinicAttachmentsTab({
  attachments,
}: {
  attachments: ClinicAttachmentItem[];
}) {
  if (attachments.length === 0) {
    return (
      <Card className="border-dashed border-border shadow-none">
        <CardContent className="flex flex-col items-center justify-center gap-2 py-12 text-center">
          <ImageIcon className="size-8 text-muted-foreground/60" />
          <p className="text-sm text-muted-foreground">
            هنوز تصویر یا مدرکی برای نمایش در این کلینیک ثبت نشده است.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {attachments.map((att) => {
        const isImg = isImageAttachment(att.fileType, att.fileUrl);
        return (
          <Card key={att.id} className="overflow-hidden border-border/80 shadow-none">
            {isImg ? (
              <div className="aspect-video w-full overflow-hidden bg-muted">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={att.fileUrl}
                  alt={att.title}
                  className="size-full object-cover"
                />
              </div>
            ) : (
              <div className="flex aspect-video w-full items-center justify-center bg-muted/60 text-muted-foreground">
                <FileText className="size-10" />
              </div>
            )}

            <CardContent className="flex items-center justify-between gap-2 p-3">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold">{att.title}</p>
                <p className="text-[11px] text-muted-foreground">
                  {formatJalali(new Date(att.createdAtIso))}
                </p>
              </div>
              <a
                href={att.fileUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg border border-border text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                aria-label={`مشاهده ${att.title}`}
              >
                <ExternalLink className="size-4" />
              </a>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
