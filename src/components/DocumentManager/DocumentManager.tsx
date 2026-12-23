import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Alert,
  Box,
  Button,
  ButtonBase,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Paper,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import UploadFileOutlinedIcon from "@mui/icons-material/UploadFileOutlined";
import { createServerAxiosInstance } from "../../config/axiosInstance";
import { DocumentThumbnail } from "./DocumentThumbnail";

type DocumentRecord = {
  id: string;
  name: string;
  mime: string;
  size: number;
  updatedAt: string;
};
type Action = {
  kind: "rename" | "delete" | "replace";
  document: DocumentRecord;
  file?: File;
};
const ACCEPT = ".pdf,.doc,.docx,.xls,.xlsx,.jpg,.jpeg,.png,.webp,.gif";

export function DocumentManager({
  endpoint,
  canManage,
  category = "forms-and-procedures",
  branchId,
}: {
  endpoint: string;
  canManage: boolean;
  category?: string;
  branchId?: string;
}) {
  const api = useMemo(() => {
    const instance = createServerAxiosInstance(endpoint);
    instance.defaults.params = { category, ...(branchId ? { branchId } : {}) };
    return instance;
  }, [endpoint, category, branchId]);
  const [documents, setDocuments] = useState<DocumentRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [action, setAction] = useState<Action | null>(null);
  const [name, setName] = useState("");
  const [preview, setPreview] = useState<{
    document: DocumentRecord;
    url?: string;
  } | null>(null);
  const uploadInput = useRef<HTMLInputElement>(null);
  const replaceInput = useRef<HTMLInputElement>(null);
  const replaceTarget = useRef<DocumentRecord | null>(null);
  const showThumbnails = category === "forms-and-procedures";
  const refresh = useCallback(async () => {
    try {
      setDocuments((await api.get<DocumentRecord[]>("")).data);
    } catch {
      setError("טעינת המסמכים נכשלה. יש לנסות שוב.");
    } finally {
      setLoading(false);
    }
  }, [api]);
  useEffect(() => {
    void refresh();
  }, [refresh]);

  const run = async (operation: () => Promise<unknown>, message: string) => {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await operation();
      setAction(null);
      setNotice(message);
      await refresh();
    } catch {
      setError("הפעולה נכשלה. יש לרענן ולנסות שוב.");
    } finally {
      setBusy(false);
    }
  };
  const validFile = (file: File) => {
    if (
      !file.size ||
      file.size > 10 * 1024 * 1024 ||
      !ACCEPT.split(",").some((ext) => file.name.toLowerCase().endsWith(ext))
    ) {
      setError("יש לבחור קובץ נתמך בגודל עד 10 MB");
      return false;
    }
    return true;
  };
  const upload = (file: File, id?: string) => {
    const data = new FormData();
    data.append("file", file);
    return id ? api.put(`/${id}`, data) : api.post("", data);
  };
  const confirm = () => {
    if (!action) return;
    void run(
      () =>
        action.kind === "delete"
          ? api.delete(`/${action.document.id}`)
          : action.kind === "rename"
            ? api.patch(`/${action.document.id}`, { name: name.trim() })
            : upload(action.file!, action.document.id),
      "השינויים נשמרו",
    );
  };
  const download = async (document: DocumentRecord) => {
    setBusy(true);
    setError("");
    try {
      const { data } = await api.get<{
        url: string;
      }>(`/${document.id}/download`);
      const response = await fetch(data.url);
      if (!response.ok) throw new Error("Download failed");
      const objectUrl = URL.createObjectURL(await response.blob());
      const link = window.document.createElement("a");
      link.href = objectUrl;
      link.download = document.name;
      link.rel = "noopener";
      window.document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 60_000);
    } catch {
      setError("הורדת המסמך נכשלה");
    } finally {
      setBusy(false);
    }
  };
  const view = async (document: DocumentRecord) => {
    setBusy(true);
    setError("");
    try {
      if (
        document.mime === "application/pdf" ||
        document.mime.startsWith("image/")
      ) {
        const { data } = await api.get<{
          url: string;
        }>(`/${document.id}/view`);
        setPreview({ document, url: data.url });
      } else setPreview({ document });
    } catch {
      setError("פתיחת המסמך נכשלה");
    } finally {
      setBusy(false);
    }
  };
  return (
    <Box
      dir="rtl"
      sx={{
        "& .MuiButton-root, & .MuiPaper-root, & .MuiOutlinedInput-root": {
          borderRadius: "4px",
        },
      }}
    >
      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}
      {notice && (
        <Alert severity="success" sx={{ mb: 2 }}>
          {notice}
        </Alert>
      )}
      <Stack direction="row" gap={2} alignItems="center" mb={2}>
        {canManage && (
          <Button
            variant="contained"
            startIcon={<UploadFileOutlinedIcon />}
            disabled={busy}
            onClick={() => uploadInput.current?.click()}
          >
            העלאת קובץ
          </Button>
        )}
        <Typography variant="body2" color="text.secondary">
          PDF, Word, Excel ותמונות · עד 10 MB ·{" "}
          {branchId ? "מסמכי הסניף הנבחר" : "משותף לכל הסניפים"}
        </Typography>
        <Button disabled={busy || loading} onClick={() => void refresh()}>
          רענון
        </Button>
      </Stack>
      <input
        hidden
        type="file"
        accept={ACCEPT}
        ref={uploadInput}
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (file && validFile(file))
            void run(() => upload(file), "הקובץ הועלה");
        }}
      />
      <input
        hidden
        type="file"
        accept={ACCEPT}
        ref={replaceInput}
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (file && replaceTarget.current && validFile(file))
            setAction({
              kind: "replace",
              document: replaceTarget.current,
              file,
            });
        }}
      />
      {loading ? (
        <CircularProgress aria-label="טוען מסמכים" />
      ) : !documents.length ? (
        <Paper sx={{ p: 4, textAlign: "center" }}>אין מסמכים להצגה</Paper>
      ) : (
        <Box
          sx={
            showThumbnails
              ? {
                  display: "grid",
                  gridTemplateColumns:
                    "repeat(auto-fill, minmax(min(100%, 300px), 1fr))",
                  gap: 2,
                }
              : { display: "grid", gap: 1 }
          }
        >
          {documents.map((document) => (
            <Paper
              key={document.id}
              sx={{
                p: showThumbnails ? 0 : 2,
                borderRadius: "4px",
                overflow: "hidden",
                minWidth: 0,
              }}
            >
              {showThumbnails && (
                <ButtonBase
                  disabled={busy}
                  onClick={() => void view(document)}
                  aria-label={`תצוגה מקדימה של ${document.name}`}
                  sx={{ width: "100%", display: "block" }}
                >
                  <DocumentThumbnail
                    key={`${document.id}/${document.updatedAt}`}
                    api={api}
                    document={document}
                  />
                </ButtonBase>
              )}
              <Stack
                direction={
                  showThumbnails ? "column" : { xs: "column", md: "row" }
                }
                alignItems={showThumbnails ? "stretch" : { md: "center" }}
                justifyContent="space-between"
                gap={1}
                sx={showThumbnails ? { p: 2 } : undefined}
              >
                <Box sx={{ minWidth: 0, overflowWrap: "anywhere" }}>
                  <Typography fontWeight={700}>
                    <bdi>{document.name}</bdi>
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    {(document.size / 1024).toFixed(0)} KB ·{" "}
                    {new Date(document.updatedAt).toLocaleDateString("he-IL")}
                  </Typography>
                </Box>
                <Stack direction="row" flexWrap="wrap" gap={0.5}>
                  <Button disabled={busy} onClick={() => void view(document)}>
                    תצוגה מקדימה
                  </Button>
                  <Button
                    disabled={busy}
                    onClick={() => void download(document)}
                  >
                    הורדה
                  </Button>
                  {canManage && (
                    <>
                      <Button
                        disabled={busy}
                        onClick={() => {
                          setName(document.name);
                          setAction({ kind: "rename", document });
                        }}
                      >
                        שינוי שם
                      </Button>
                      <Button
                        disabled={busy}
                        onClick={() => {
                          replaceTarget.current = document;
                          replaceInput.current?.click();
                        }}
                      >
                        החלפה
                      </Button>
                      <Button
                        color="error"
                        disabled={busy}
                        onClick={() => setAction({ kind: "delete", document })}
                      >
                        מחיקה
                      </Button>
                    </>
                  )}
                </Stack>
              </Stack>
            </Paper>
          ))}
        </Box>
      )}
      <Dialog
        PaperProps={{
          sx: {
            borderRadius: "4px",
            "& .MuiButton-root, & .MuiOutlinedInput-root": {
              borderRadius: "4px",
            },
          },
        }}
        open={!!action}
        onClose={() => {
          if (!busy) setAction(null);
        }}
        dir="rtl"
        fullWidth
        maxWidth="xs"
      >
        <DialogTitle>
          {action?.kind === "rename"
            ? "שינוי שם מסמך"
            : action?.kind === "delete"
              ? "מחיקת מסמך"
              : "החלפת קובץ"}
        </DialogTitle>
        <DialogContent>
          {action?.kind === "rename" ? (
            <TextField
              autoFocus
              fullWidth
              label="שם מסמך"
              value={name}
              onChange={(e) => setName(e.target.value)}
              inputProps={{ maxLength: 200 }}
              sx={{ mt: 1 }}
              slotProps={{ htmlInput: { dir: "auto" } }}
            />
          ) : (
            <Typography>
              האם {action?.kind === "delete" ? "למחוק" : "להחליף"} את ״
              <bdi>{action?.document.name}</bdi>״{" "}
              {branchId ? "בסניף הנבחר" : "עבור כל הסניפים"}?
            </Typography>
          )}
        </DialogContent>
        <DialogActions>
          <Button disabled={busy} onClick={() => setAction(null)}>
            ביטול
          </Button>
          <Button
            variant="contained"
            color={action?.kind === "delete" ? "error" : "primary"}
            disabled={busy || (action?.kind === "rename" && !name.trim())}
            onClick={confirm}
          >
            אישור
          </Button>
        </DialogActions>
      </Dialog>
      <Dialog
        PaperProps={{
          sx: {
            borderRadius: "4px",
            "& .MuiButton-root": { borderRadius: "4px" },
          },
        }}
        open={!!preview}
        onClose={() => setPreview(null)}
        fullWidth
        maxWidth="lg"
        dir="rtl"
      >
        <DialogTitle>
          <bdi>{preview?.document.name}</bdi>
        </DialogTitle>
        <DialogContent>
          {preview?.url ? (
            preview.document.mime === "application/pdf" ? (
              <Box
                component="iframe"
                title={preview.document.name}
                src={preview.url}
                sx={{ width: "100%", height: "70vh", border: 0 }}
              />
            ) : (
              <Box
                component="img"
                alt={preview.document.name}
                src={preview.url}
                sx={{
                  maxWidth: "100%",
                  maxHeight: "70vh",
                  display: "block",
                  mx: "auto",
                }}
              />
            )
          ) : (
            <Typography>
              ניתן להוריד את הקובץ ולפתוח אותו ב-Word או ב-Excel.
            </Typography>
          )}
        </DialogContent>
        <DialogActions>
          <Button
            disabled={busy}
            onClick={() => {
              if (preview) void download(preview.document);
            }}
          >
            הורדה
          </Button>
          <Button onClick={() => setPreview(null)}>סגירה</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
