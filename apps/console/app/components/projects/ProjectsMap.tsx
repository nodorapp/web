import { colors } from "@nodora/ui/tokens";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { useTranslation } from "react-i18next";
import { MapContainer, Marker, Popup, TileLayer } from "react-leaflet";
import { Link } from "react-router";
import type { ProjectSummary } from "../../core/projects/projects-api";

// A plain inline-SVG pin via DivIcon, not Leaflet's default raster marker
// (whose image URLs resolve relative to the page, not the bundle, and
// 404 under Vite without extra asset-copying config) — this sidesteps
// that entirely and lets each pin's color carry status at a glance. Kept
// the same hex in both themes: a vivid pin reads fine on either basemap,
// and status color is the point, not theme-matching.
function pinIcon(color: string) {
  return L.divIcon({
    className: "",
    html: `<svg width="26" height="34" viewBox="0 0 26 34" xmlns="http://www.w3.org/2000/svg">
      <path d="M13 0C5.8 0 0 5.8 0 13c0 9.5 13 21 13 21s13-11.5 13-21C26 5.8 20.2 0 13 0z" fill="${color}"/>
      <circle cx="13" cy="13" r="4.5" fill="white"/>
    </svg>`,
    iconSize: [26, 34],
    iconAnchor: [13, 34],
    popupAnchor: [0, -32],
  });
}

const activeIcon = pinIcon(colors.light.primary);
const finishedIcon = pinIcon(colors.light.success);

// OpenStreetMap's own tile servers — free, no API key, no account. Their
// usage policy (operations.osmfoundation.org/policies/tiles) asks that
// heavy or commercial traffic self-host instead; fine for this console's
// volume, but worth revisiting if map traffic grows a lot. There's no
// official dark tile set, so dark mode comes from inverting these same
// tiles with a CSS filter (app.css's `.dark .leaflet-tile-pane` rule)
// rather than a second tile source.
const OSM_TILE_URL = "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png";

type LocatedProject = ProjectSummary & { latitude: number; longitude: number };

export function ProjectsMap({ orgId, projects }: { orgId: string; projects: ProjectSummary[] }) {
  const { t } = useTranslation();
  const located = projects.filter(
    (project): project is LocatedProject => project.latitude !== null && project.longitude !== null,
  );

  if (located.length === 0) {
    return (
      <div className="flex h-80 flex-col items-center justify-center gap-1 rounded-xl border border-border bg-surface text-center text-sm text-muted">
        <p>{t("dashboard.noLocationsYet")}</p>
        <p className="text-xs">{t("dashboard.noLocationsHint")}</p>
      </div>
    );
  }

  const bounds = L.latLngBounds(located.map((project) => [project.latitude, project.longitude]));

  return (
    <div className="h-80 overflow-hidden rounded-xl border border-border shadow-sm [&_.leaflet-control-attribution]:text-[10px]">
      <MapContainer
        bounds={bounds}
        boundsOptions={{ padding: [32, 32] }}
        scrollWheelZoom={false}
        className="h-full w-full"
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url={OSM_TILE_URL}
        />
        {located.map((project) => (
          <Marker
            key={project.id}
            position={[project.latitude, project.longitude]}
            icon={project.isFinished ? finishedIcon : activeIcon}
          >
            <Popup>
              <p className="text-sm font-semibold text-fg">{project.name}</p>
              <Link
                to={`/orgs/${orgId}/projects/${project.id}`}
                className="text-sm text-primary hover:underline"
              >
                {t("dashboard.viewProject")} &rarr;
              </Link>
            </Popup>
          </Marker>
        ))}
      </MapContainer>
    </div>
  );
}
