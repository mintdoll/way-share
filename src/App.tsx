import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { SiteLayout, NotFoundPage } from "./components/SiteLayout";
import { FeedPage } from "./pages/FeedPage";
import { ProfilePage } from "./pages/ProfilePage";
import { RouteDetailsPage } from "./pages/RouteDetailsPage";
import { CreateRoutePage } from "./pages/CreateRoutePage";
import { MapPage } from "./pages/MapPage";
import { EditRoutePage } from "./pages/EditRoutePage";
import { LoginPage } from "./pages/LoginPage";
import { RegisterPage } from "./pages/RegisterPage";
import { ProfileSettingsPage } from "./pages/ProfileSettingsPage";
import { AdminPage } from "./pages/AdminPage";

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<SiteLayout />}>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/" element={<FeedPage />} />
          <Route path="/map" element={<MapPage />} />
          <Route path="/routes" element={<Navigate to="/" replace />} />
          <Route path="/routes/new" element={<CreateRoutePage />} />
          <Route path="/routes/:routeId/edit" element={<EditRoutePage />} />
          <Route path="/settings" element={<ProfileSettingsPage />} />
          <Route path="/admin" element={<AdminPage />} />
          <Route
            path="/routes/:routeId"
            element={<RouteDetailsPage />}
          />
          <Route
            path="/profile/:userId"
            element={<ProfilePage />}
          />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}