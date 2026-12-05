import ConstructionOutlinedIcon from "@mui/icons-material/ConstructionOutlined";
import FolderOpenOutlinedIcon from "@mui/icons-material/FolderOpenOutlined";
import {
  Box,
  Breadcrumbs,
  Link,
  Paper,
  Typography,
} from "@mui/material";
import { Link as RouterLink } from "react-router-dom";
import { AdministrativeDocuments } from '../../../components/DocumentManager/AdministrativeDocuments';
import { DOCUMENT_CATEGORIES } from '../../../components/DocumentManager/document-categories';

export interface PlaceholderBreadcrumb {
  label: string;
  path?: string;
}

export interface AdministrativePlaceholderPageProps {
  title: string;
  breadcrumbs: PlaceholderBreadcrumb[];
}

export const AdministrativePlaceholderPage: React.FC<
  AdministrativePlaceholderPageProps
> = ({ title, breadcrumbs }) => {
  return (
  <Box
    dir="rtl"
    sx={{
      minHeight: "100dvh",
      px: { xs: 2, md: 3 },
      pt: { xs: 10, md: 11 },
      pb: 3,
      color: "var(--color-text)",
      background:
        "linear-gradient(180deg, var(--color-canvas) 0%, rgba(255,255,255,0.94) 100%)",
    }}
  >
    <Box sx={{ width: "100%", maxWidth: 1480, mx: "auto" }}>
      <Breadcrumbs
        aria-label="פירורי לחם"
        separator="‹"
        sx={{ mb: 2, color: "var(--color-text-secondary)" }}
      >
        <Link component={RouterLink} to="/dashboard" underline="hover" color="inherit">
          בית
        </Link>
        {breadcrumbs.map((breadcrumb, index) =>
          breadcrumb.path ? (
            <Link
              key={`${breadcrumb.label}-${index}`}
              component={RouterLink}
              to={breadcrumb.path}
              underline="hover"
              color="inherit"
            >
              {breadcrumb.label}
            </Link>
          ) : (
            <Typography
              key={`${breadcrumb.label}-${index}`}
              color="text.primary"
              aria-current={index === breadcrumbs.length - 1 ? "page" : undefined}
            >
              {breadcrumb.label}
            </Typography>
          ),
        )}
      </Breadcrumbs>

      <Box component="header" sx={{ display: "flex", alignItems: "center", gap: 1.5, mb: 2.25 }}>
        <Box
          aria-hidden="true"
          sx={{
            width: 44,
            height: 44,
            display: "grid",
            placeItems: "center",
            flexShrink: 0,
            borderRadius: "13px",
            color: "var(--color-primary)",
            bgcolor: "var(--color-primary-soft)",
            border: "1px solid rgba(var(--color-primary-rgb), 0.16)",
          }}
        >
          <FolderOpenOutlinedIcon />
        </Box>
        <Typography component="h1" sx={{ fontWeight: 750, fontSize: "1.65rem", lineHeight: 1.2 }}>
          {title}
        </Typography>
      </Box>

      {DOCUMENT_CATEGORIES[title] ? <AdministrativeDocuments category={DOCUMENT_CATEGORIES[title]} /> : <Paper
        component="section"
        elevation={1}
        sx={{
          minHeight: 280,
          display: "grid",
          placeItems: "center",
          p: 3,
          textAlign: "center",
          borderRadius: 4,
          border: "1px solid var(--color-border-subtle)",
          bgcolor: "var(--color-surface)",
        }}
      >
        <Box>
          <ConstructionOutlinedIcon
            aria-hidden="true"
            sx={{ fontSize: 42, mb: 1, color: "var(--color-primary)" }}
          />
          <Typography sx={{ fontWeight: 750, fontSize: "1.05rem", mb: 0.5 }}>
            האזור מוכן להמשך פיתוח
          </Typography>
          <Typography color="text.secondary">
            התוכן והפעולות עבור {title} יתווספו בשלבים הבאים.
          </Typography>
        </Box>
      </Paper>}
    </Box>
  </Box>
  );
};
