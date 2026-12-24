import { colors } from "@nodora/ui/tokens";
import { useQueries } from "@tanstack/react-query";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { useTranslation } from "react-i18next";
import { MapContainer, Marker, Popup, TileLayer } from "react-leaflet";
import { Link } from "react-router";
import type { MediaAsset } from "../../core/observations/media-api";
import type { Observation } from "../../core/observations/observations-api";
import { observationMediaQuery } from "../../core/observations/queries";

// Same inline-SVG DivIcon pattern as ProjectsMap, for the same reason
// (Leaflet's default raster marker 404s under Vite without extra
// asset-copying config) — two colors here, not a status split like
// ProjectsMap's active/finished, but a *data-source* split: an
// observation's own location (captured once, by whichever device
// created it) vs. a specific photo's location (captured per-photo, by
// mobile's camera, only on Pro/Business — see hasPhotoLocation below).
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

const observationIcon = pinIcon(colors.light.primary);
const photoIcon = pinIcon(colors.light.accent);

const OSM_TILE_URL = "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png";

type LocatedObservation = Observation & { latitude: number; longitude: number };
type LocatedPhoto = MediaAsset & { latitude: number; longitude: number };

function isLocatedObservation(o: Observation): o is LocatedObservation {
  return o.latitude !== null && o.longitude !== null;
}

function isLocatedPhoto(a: MediaAsset): a is LocatedPhoto {
  return a.status === "available" && a.latitude !== null && a.longitude !== null;
}

/**
 * Plots every observation that has its own location, always (every
 * plan — this is the same data ObservationRow already shows as text).
 * Photo-level pins (each photo's own, separately-captured location) only
 * ever render for an org entitled to the photo_location plan feature —
 * the API already redacts that data for a Free-plan org, so
 * hasPhotoLocation is really just "don't bother fetching/plotting
 * something the backend would hand back empty anyway".
 *
 * The map itself is never hidden from Free: like org-dashboard's
 * deleted-projects section (restore is Pro/Business too), seeing pins
 * for observation locations while a visible note says photo-level pins
 * are a paid feature is itself part of what sells the upgrade.
 */
export function ObservationsMap({
  orgId,
  observations,
  hasPhotoLocation,
}: {
  orgId: string;
  observations: Observation[];
  hasPhotoLocation: boolean;
}) {
  const { t } = useTranslation();

  const mediaResults = useQueries({
    queries: observations.map((o) => ({ ...observationMediaQuery(o.id), enabled: hasPhotoLocation })),
  });

  const located = observations.filter(isLocatedObservation);
  const photoPins = hasPhotoLocation
    ? mediaResults.flatMap((result, index) => {
        const observation = observations[index];
        return (result.data ?? [])
          .filter(isLocatedPhoto)
          .map((asset) => ({ asset, observationSequenceNumber: observation.sequenceNumber }));
      })
    : [];

  if (located.length === 0 && photoPins.length === 0) {
    return (
      <div className="flex h-80 flex-col items-center justify-center gap-1 rounded-xl border border-border bg-surface text-center text-sm text-muted">
        <p>{t("observations.noLocationsYet")}</p>
        <p className="text-xs">{t("observations.noLocationsHint")}</p>
      </div>
    );
  }

  const bounds = L.latLngBounds([
    ...located.map((o): [number, number] => [o.latitude, o.longitude]),
    ...photoPins.map(({ asset }): [number, number] => [asset.latitude, asset.longitude]),
  ]);

  return (
    <div className="space-y-2">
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
          {located.map((o) => (
            <Marker key={o.id} position={[o.latitude, o.longitude]} icon={observationIcon}>
              <Popup>
                <p className="text-sm font-semibold text-fg">
                  {t("observations.observationNumber", { number: o.sequenceNumber })}
                </p>
                {o.comment !== "" && <p className="mt-1 max-w-[16rem] text-sm text-muted">{o.comment}</p>}
              </Popup>
            </Marker>
          ))}
          {photoPins.map(({ asset, observationSequenceNumber }) => (
            <Marker key={asset.id} position={[asset.latitude, asset.longitude]} icon={photoIcon}>
              <Popup>
                <p className="text-sm font-semibold text-fg">
                  {t("observations.photoFromObservationNumber", { number: observationSequenceNumber })}
                </p>
              </Popup>
            </Marker>
          ))}
        </MapContainer>
      </div>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
        <span className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full" style={{ backgroundColor: colors.light.primary }} />
          {t("observations.legendObservationLocation")}
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full" style={{ backgroundColor: colors.light.accent }} />
          {t("observations.legendPhotoLocation")}
        </span>
      </div>

      {!hasPhotoLocation && (
        <p className="rounded-md bg-primary/5 px-3 py-2 text-xs text-muted">
          {t("observations.photoLocationUpsell")}{" "}
          <Link to={`/orgs/${orgId}/billing`} className="font-medium text-primary hover:underline">
            {t("common.upgradePlan")}
          </Link>
        </p>
      )}
    </div>
  );
}
