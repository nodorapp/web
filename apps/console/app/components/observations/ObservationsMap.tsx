import { colors } from "@nodora/ui/tokens";
import { useQueries } from "@tanstack/react-query";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { Lock } from "lucide-react";
import { useState } from "react";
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
// created it) vs. a specific photo's location (captured per-photo).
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

type MapView = "observations" | "images";

type LocatedObservation = Observation & { latitude: number; longitude: number };
type LocatedPhoto = MediaAsset & { latitude: number; longitude: number };

function isLocatedObservation(o: Observation): o is LocatedObservation {
  return o.latitude !== null && o.longitude !== null;
}

function isLocatedPhoto(a: MediaAsset): a is LocatedPhoto {
  return a.status === "available" && a.latitude !== null && a.longitude !== null;
}

/**
 * The whole map — both the Observations and Images layers — is a
 * Pro/Business feature, gated on hasPhotoLocation: a Free org sees a
 * single upgrade teaser instead, never the map itself. (ObservationRow's
 * own plain-text coordinates stay visible on every plan — only the map
 * visualization is paywalled.) Once entitled, the Observations/Images
 * tabs below switch which single layer is plotted — never both pin
 * colors on the map together.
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
  const [view, setView] = useState<MapView>("observations");

  const mediaResults = useQueries({
    queries: observations.map((o) => ({
      ...observationMediaQuery(o.id),
      enabled: hasPhotoLocation && view === "images",
    })),
  });

  if (!hasPhotoLocation) {
    return (
      <div className="relative flex h-80 flex-col items-center justify-center overflow-hidden rounded-xl border border-dashed border-primary/30 bg-primary/5 p-6 text-center">
        {/* Purely decorative — not a real location (nothing is fetched for
            a Free org to begin with) — it illustrates the map being
            gated, it doesn't claim to be data. */}
        <svg
          aria-hidden="true"
          className="pointer-events-none absolute -top-4 -right-4 opacity-25 blur-[2px]"
          width="64"
          height="84"
          viewBox="0 0 26 34"
        >
          <path
            d="M13 0C5.8 0 0 5.8 0 13c0 9.5 13 21 13 21s13-11.5 13-21C26 5.8 20.2 0 13 0z"
            fill={colors.light.accent}
          />
          <circle cx="13" cy="13" r="4.5" fill="white" />
        </svg>
        <span className="flex h-9 w-9 items-center justify-center rounded-full bg-primary/10 text-primary">
          <Lock className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
        </span>
        <p className="mt-3 text-sm font-semibold text-fg">{t("observations.mapUpsellHeading")}</p>
        <p className="mt-1 max-w-xs text-sm text-muted">{t("observations.mapUpsell")}</p>
        <Link
          to={`/orgs/${orgId}/billing`}
          className="mt-3 inline-flex items-center rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-primary-fg hover:bg-primary-hover"
        >
          {t("common.upgradePlan")}
        </Link>
      </div>
    );
  }

  const located = observations.filter(isLocatedObservation);
  const photoPins =
    view === "images"
      ? mediaResults.flatMap((result, index) => {
          const observation = observations[index];
          return (result.data ?? [])
            .filter(isLocatedPhoto)
            .map((asset) => ({ asset, observationSequenceNumber: observation.sequenceNumber }));
        })
      : [];

  const tabs = (
    <div className="flex gap-1 rounded-lg border border-border bg-surface p-1 text-xs font-medium">
      <button
        type="button"
        onClick={() => setView("observations")}
        className={`rounded-md px-3 py-1.5 transition-colors ${
          view === "observations" ? "bg-primary text-primary-fg" : "text-muted hover:text-fg"
        }`}
      >
        {t("observations.viewObservations")}
      </button>
      <button
        type="button"
        onClick={() => setView("images")}
        className={`rounded-md px-3 py-1.5 transition-colors ${
          view === "images" ? "bg-primary text-primary-fg" : "text-muted hover:text-fg"
        }`}
      >
        {t("observations.viewImages")}
      </button>
    </div>
  );

  const pins =
    view === "observations"
      ? located.map((o) => ({ id: o.id, position: [o.latitude, o.longitude] as [number, number] }))
      : photoPins.map(({ asset }) => ({ id: asset.id, position: [asset.latitude, asset.longitude] as [number, number] }));

  if (pins.length === 0) {
    return (
      <div className="space-y-2">
        {tabs}
        <div className="flex h-80 flex-col items-center justify-center gap-1 rounded-xl border border-border bg-surface text-center text-sm text-muted">
          <p>{t(view === "observations" ? "observations.noLocationsYet" : "observations.noPhotoLocationsYet")}</p>
          <p className="text-xs">{t(view === "observations" ? "observations.noLocationsHint" : "observations.noPhotoLocationsHint")}</p>
        </div>
      </div>
    );
  }

  const bounds = L.latLngBounds(pins.map((p) => p.position));

  return (
    <div className="space-y-2">
      {tabs}
      <div className="h-80 overflow-hidden rounded-xl border border-border shadow-sm [&_.leaflet-control-attribution]:text-[10px]">
        <MapContainer
          key={view}
          bounds={bounds}
          boundsOptions={{ padding: [32, 32] }}
          scrollWheelZoom={false}
          className="h-full w-full"
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url={OSM_TILE_URL}
          />
          {view === "observations"
            ? located.map((o) => (
                <Marker key={o.id} position={[o.latitude, o.longitude]} icon={observationIcon}>
                  <Popup>
                    <p className="text-sm font-semibold text-fg">
                      {t("observations.observationNumber", { number: o.sequenceNumber })}
                    </p>
                    {o.comment !== "" && <p className="mt-1 max-w-[16rem] text-sm text-muted">{o.comment}</p>}
                  </Popup>
                </Marker>
              ))
            : photoPins.map(({ asset, observationSequenceNumber }) => (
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
    </div>
  );
}
