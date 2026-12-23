import { useState } from "react";
import { Box, GlobalStyles } from "@mui/material";
import Navbar from "../Navbar/Navbar";
import { SideMenu } from "../SideMenu/SideMenu";

interface AppShellProps {
  children: React.ReactNode;
}

export const AppShell: React.FC<AppShellProps> = ({ children }) => {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <Box
      dir="rtl"
      sx={{
        minHeight: "100dvh",
        width: "100%",
        overflowX: "clip",
        background:
          "linear-gradient(180deg, rgba(251, 248, 251, 0.92) 0%, #f7f7f8 100%)",
      }}
    >
      <GlobalStyles
        styles={{
          "@media (max-width: 767px)": {
            ".MuiDialog-paper:not(.MuiDialog-paperFullScreen)": {
              margin: 12,
              width: "calc(100% - 24px)",
              maxHeight: "calc(100dvh - 24px)",
            },
            ".MuiDialogTitle-root, .MuiDialogContent-root, .MuiDialogActions-root":
              {
                paddingInline: 16,
                overflowWrap: "anywhere",
              },
            ".MuiDialogActions-root": { flexWrap: "wrap" },
            ".MuiDialogActions-root .MuiButton-root": { minHeight: 44 },
          },
        }}
      />
      <Navbar
        title="עת לעשות"
        menuOpen={menuOpen}
        onMenuClick={() => setMenuOpen((value) => !value)}
      />
      <SideMenu
        open={menuOpen}
        onClose={() => setMenuOpen(false)}
        onExpand={() => setMenuOpen(true)}
      />
      <Box
        component="main"
        sx={{
          minWidth: 0,
          width: "100%",
          boxSizing: "border-box",
          paddingInlineStart: { xs: "76px", md: menuOpen ? "296px" : "84px" },
          overflowX: "clip",
          "@media (max-width: 767px)": {
            width: "100%",
            marginInlineStart: 0,
            "& .MuiTableContainer-root": {
              maxWidth: "100%",
              overflowX: "auto",
              overscrollBehaviorInline: "contain",
            },
            "& .MuiButton-root": { minHeight: 44 },
            "& .MuiTypography-h3, & .MuiTypography-h4": {
              fontSize: "clamp(1.45rem, 6vw, 2rem)",
              overflowWrap: "anywhere",
            },
          },
        }}
      >
        {children}
      </Box>
    </Box>
  );
};
