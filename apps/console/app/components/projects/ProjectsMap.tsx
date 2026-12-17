import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { MapContainer, Marker, Popup, TileLayer } from "react-leaflet";
import { Link } from "react-router";
import type { ProjectSummary } from "../../core/projects/projects-api";

// A plain inline-SVG pin via DivIcon, not Leaflet's default raster marker
// (whose image URLs resolve relative to the page, not the bundle, and
// 404 under Vite without extra asset-copying config) — this sidesteps
// that entirely and lets each pin's color carry status at a glance.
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

const activeIcon = pinIcon("#2a5fd9");
const finishedIcon = pinIcon("#2e9e63");

type LocatedProject = ProjectSummary & { latitude: number; longitude: number };

export function ProjectsMap({ orgId, projects }: { orgId: string; projects: ProjectSummary[] }) {
  const located = projects.filter(
    (project): project is LocatedProject => project.latitude !== null && project.longitude !== null,
  );

  if (located.length === 0) {
    return (
      <div className="flex h-80 flex-col items-center justify-center gap-1 rounded-xl border border-border bg-surface text-center text-sm text-muted">
        <p>No project locations confirmed yet.</p>
        <p className="text-xs">Locations are confirmed from the mobile app in the field.</p>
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
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>'
          url="https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png"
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
                View project &rarr;
              </Link>
            </Popup>
          </Marker>
        ))}
      </MapContainer>
    </div>
  );
}
