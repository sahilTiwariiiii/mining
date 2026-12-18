import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Navigate, Route, Routes } from "react-router";
import "./global.css";

import Login from "./routes/login";
import AppShell from "./routes/_app";
import Dashboard from "./routes/_app._index";
import Mines from "./routes/_app.mines";
import MaterialMaster from "./routes/_app.material-master";
import Stockyards from "./routes/_app.stockyards";
import Masters from "./routes/_app.masters";
import SitePage from "./routes/_app.site.$id";
import OfficePage from "./routes/_app.office.$id";
import HrPage from "./routes/_app.hr.$empNo";
import ModulePage from "./routes/_app.m.$slug";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/" element={<AppShell />}>
          <Route index element={<Dashboard />} />
          <Route path="mines" element={<Mines />} />
          <Route path="material-master" element={<MaterialMaster />} />
          <Route path="stockyards" element={<Stockyards />} />
          <Route path="masters" element={<Masters />} />
          <Route path="site/:id" element={<SitePage />} />
          <Route path="office/:id" element={<OfficePage />} />
          <Route path="hr/:empNo" element={<HrPage />} />
          <Route path="m/:slug" element={<ModulePage />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  </StrictMode>,
);
