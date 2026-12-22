import { useEffect, useRef, useState } from "react";
import { Box, CircularProgress, Typography } from "@mui/material";
import type { AxiosInstance } from "axios";

/** Uses the same authorized, short-lived URLs as the full document preview. */
export function DocumentThumbnail({
  api,
  document,
}: {
  api: AxiosInstance;
  document: { id: string; name: string; mime: string };
}) {
  const container = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  const [url, setUrl] = useState("");
  const [failed, setFailed] = useState(false);
  const supported =
    (document.mime === "application/pdf" &&
      navigator.pdfViewerEnabled === true) ||
    document.mime.startsWith("image/");

  useEffect(() => {
    if (!supported || !container.current) return;
    if (!("IntersectionObserver" in window)) {
      setVisible(true);
      return;
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: "120px" },
    );
    observer.observe(container.current);
    return () => observer.disconnect();
  }, [supported]);

  useEffect(() => {
    if (!visible || !supported) return;
    const controller = new AbortController();
    void api
      .get<{ url: string }>(`/${document.id}/view`, {
        signal: controller.signal,
      })
      .then(({ data }) => {
        if (!controller.signal.aborted) setUrl(data.url);
      })
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true);
      });
    return () => controller.abort();
  }, [api, document.id, supported, visible]);

  return (
    <Box
      ref={container}
      sx={{
        width: "100%",
        aspectRatio: "16 / 10",
        overflow: "hidden",
        position: "relative",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        bgcolor: "var(--color-surface-muted)",
        borderBottom: "1px solid var(--color-border-subtle)",
      }}
    >
      {supported && !failed ? (
        url ? (
          document.mime === "application/pdf" ? (
            <Box
              component="iframe"
              title={`עמוד ראשון של ${document.name}`}
              tabIndex={-1}
              src={`${url}#page=1&view=Fit&toolbar=0&navpanes=0&scrollbar=0`}
              loading="lazy"
              sx={{
                width: "100%",
                height: "100%",
                border: 0,
                pointerEvents: "none",
              }}
            />
          ) : (
            <Box
              component="img"
              src={url}
              alt={`תצוגה מקדימה של ${document.name}`}
              loading="lazy"
              onError={() => setFailed(true)}
              sx={{ width: "100%", height: "100%", objectFit: "contain" }}
            />
          )
        ) : (
          <CircularProgress size={24} aria-label="טוען תצוגה מקדימה" />
        )
      ) : (
        <Typography
          variant="body2"
          color="text.secondary"
          sx={{ p: 2, textAlign: "center" }}
        >
          {document.name.split(".").at(-1)?.toUpperCase()}
          <br />
          תצוגה מקדימה אינה זמינה
          <br />
          ניתן לפתוח באמצעות הורדת הקובץ
        </Typography>
      )}
    </Box>
  );
}
