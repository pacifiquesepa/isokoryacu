import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Building2, MapPin, Search } from "lucide-react";
import SuperAdminCsvExportButton from "@/components/super-admin/csv-export-button";
import SuperAdminLocationMap from "@/components/super-admin/location-map";
import {
  getSuperAdminMerchantLocations,
  MERCHANT_LOCATION_PAGE_SIZE,
} from "@/lib/data-access/super-admin-merchant-locations";
import type { GeocodedMapPoint } from "@/lib/geocoding/types";
import { geocodeMerchantLocation } from "./actions";

export const metadata: Metadata = {
  title: "Merchant Locations | ILPhotoX Shop",
  robots: { index: false, follow: false },
};

export default async function MerchantLocationsPage({
  searchParams,
}: {
  searchParams: Promise<{
    q?: string | string[];
    page?: string | string[];
    geocode?: string | string[];
  }>;
}) {
  const params = await searchParams;
  const query = (Array.isArray(params.q) ? params.q[0] : params.q ?? "")
    .trim()
    .slice(0, 100);
  const pageValue = Array.isArray(params.page) ? params.page[0] : params.page;
  const parsedPage = Number.parseInt(pageValue ?? "1", 10);
  const page = Number.isSafeInteger(parsedPage) && parsedPage > 0
    ? Math.min(parsedPage, 1000)
    : 1;
  const geocodeStatus = Array.isArray(params.geocode)
    ? params.geocode[0]
    : params.geocode;
  const data = await getSuperAdminMerchantLocations(query, page);
  const pageCount = Math.max(1, Math.ceil(data.locationCount / MERCHANT_LOCATION_PAGE_SIZE));
  const mapLocations: GeocodedMapPoint[] = data.locations.flatMap((location) =>
    location.latitude !== null && location.longitude !== null
      ? [{
          id: location.id,
          label: location.address,
          latitude: location.latitude,
          longitude: location.longitude,
          kind: "merchant",
        }]
      : [],
  );
  const geocodeMessages: Record<string, { message: string; error?: boolean }> = {
    success: { message: "Coordinates saved for this submitted address." },
    already_geocoded: { message: "This address already has saved coordinates." },
    not_found: {
      message: "Photon did not find a matching address in Rwanda. Check the submitted address.",
      error: true,
    },
    provider_error: {
      message: "Photon could not be reached or returned invalid data. Try again later.",
      error: true,
    },
    address_changed: {
      message: "The submitted address changed during lookup. Reload and try again.",
      error: true,
    },
    record_not_found: {
      message: "The merchant application is no longer available. Reload the page.",
      error: true,
    },
    invalid_record: { message: "The selected merchant application is invalid.", error: true },
    consent_required: {
      message: "Confirm that this address may be sent to Photon before geocoding.",
      error: true,
    },
    rate_limited: {
      message: "Too many geocoding requests. Wait a minute before trying again.",
      error: true,
    },
    rate_limit_unconfigured: {
      message: "Geocoding is disabled in production until the shared rate limiter is configured.",
      error: true,
    },
    rate_limit_unavailable: {
      message: "The shared rate limiter is unavailable, so no Photon request was sent.",
      error: true,
    },
  };
  const geocodeMessage = geocodeStatus
    ? geocodeMessages[geocodeStatus]
    : undefined;

  if (page > pageCount) {
    const search = new URLSearchParams();
    if (query) search.set("q", query);
    search.set("page", String(pageCount));
    redirect(`/super-admin/merchants/merchant-locations?${search.toString()}`);
  }

  const pageHref = (nextPage: number) => {
    const search = new URLSearchParams();
    if (query) search.set("q", query);
    search.set("page", String(nextPage));
    return `/super-admin/merchants/merchant-locations?${search.toString()}`;
  };
  const exportRows = [
    ["Submitted address", "Businesses", "Approved applications", "Pending applications"],
    ...data.locations.map((location) => [
      location.address,
      String(location.businessCount),
      String(location.approvedCount),
      String(location.pendingCount),
    ]),
  ];

  return (
    <div className="super-admin-records-page">
      <div className="super-admin-records-heading">
        <div>
          <div className="super-admin-breadcrumb">
            Workspace / Merchant Management / Merchant Locations
          </div>
          <h1>Merchant Locations</h1>
          <p>Submitted business addresses grouped by exact address text.</p>
        </div>
        <MapPin aria-hidden="true" size={25} />
      </div>

      <section aria-label="Merchant location totals" className="super-admin-records-summary">
        {[
          ["Matching addresses", data.locationCount],
          ["Geocoded addresses", data.geocodedLocationCount],
          ["Business applications", data.businessCount],
          ["Approved merchants", data.approvedCount],
          ["Pending applications", data.pendingCount],
        ].map(([label, count]) => (
          <article className="super-admin-summary-card" key={label}>
            <span>{label}</span>
            <strong>{Number(count).toLocaleString("en-RW")}</strong>
          </article>
        ))}
      </section>

      <p className="super-admin-data-note" role="note">
        Geocoding is optional and only runs after a Super Admin confirms it for
        one address. That address is sent to Photon (Komoot) to find approximate
        Rwanda coordinates; results must be checked before being treated as
        verified. The map uses OpenStreetMap tiles and attribution. Photon&apos;s
        public demo may throttle heavy use. Rejected applicant data is omitted
        because it is erased after rejection.
      </p>

      {geocodeMessage && (
        <p
          className={geocodeMessage.error ? "super-admin-location-error" : "super-admin-location-success"}
          role={geocodeMessage.error ? "alert" : "status"}
        >
          {geocodeMessage.message}
        </p>
      )}

      <section className="super-admin-panel super-admin-location-map-panel">
        <div className="super-admin-panel-heading">
          <div>
            <h2>Geocoded locations on map</h2>
            <p>
              Showing {mapLocations.length.toLocaleString("en-RW")} saved
              coordinates from this page
            </p>
          </div>
        </div>
        <SuperAdminLocationMap locations={mapLocations} />
      </section>

      <section className="super-admin-panel super-admin-records-panel">
        <div className="super-admin-records-toolbar">
          <div>
            <h2>Submitted locations</h2>
            <p>{data.locationCount.toLocaleString("en-RW")} matching addresses</p>
          </div>
          <form
            action="/super-admin/merchants/merchant-locations"
            className="super-admin-record-search"
            role="search"
          >
            <Search aria-hidden="true" size={17} />
            <input
              aria-label="Search merchant locations"
              defaultValue={query}
              maxLength={100}
              name="q"
              placeholder="Search address, business, owner, or email"
              type="search"
            />
            <button type="submit">Search</button>
          </form>
          <SuperAdminCsvExportButton
            fileName={`merchant-locations-page-${data.page}`}
            label="Export page CSV"
            rows={exportRows}
          />
        </div>

        {data.locations.length ? (
          <>
            <div className="super-admin-records-table-wrap">
              <table className="super-admin-records-table">
                <thead>
                  <tr>
                    <th scope="col">Submitted address</th>
                    <th scope="col">Businesses</th>
                    <th scope="col">Approved</th>
                    <th scope="col">Pending</th>
                    <th scope="col">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {data.locations.map((location) => (
                    <tr key={location.address}>
                      <td><strong>{location.address}</strong></td>
                      <td>{location.businessCount.toLocaleString("en-RW")}</td>
                      <td>{location.approvedCount.toLocaleString("en-RW")}</td>
                      <td>{location.pendingCount.toLocaleString("en-RW")}</td>
                      <td>
                        <div className="super-admin-location-row-actions">
                          <Link
                            className="super-admin-view-action"
                            href={`/super-admin/merchants/business-information?q=${encodeURIComponent(location.address)}`}
                          >
                            <Building2 aria-hidden="true" size={15} /> View businesses
                          </Link>
                          {location.latitude !== null && location.longitude !== null ? (
                            <span className="super-admin-geocoded-status">
                              Coordinates saved
                            </span>
                          ) : (
                            <form
                              action={geocodeMerchantLocation}
                              className="super-admin-geocode-form"
                            >
                              <input name="applicationId" type="hidden" value={location.id} />
                              <input name="q" type="hidden" value={query} />
                              <input name="page" type="hidden" value={data.page} />
                              <label>
                                <input name="consent" required type="checkbox" value="yes" />
                                Send this address to Photon
                              </label>
                              <button type="submit">Geocode address</button>
                            </form>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {data.locationCount > data.pageSize && (
              <nav aria-label="Merchant location pagination" className="super-admin-pagination">
                <span>
                  Showing {(data.page - 1) * data.pageSize + 1}–
                  {Math.min(data.page * data.pageSize, data.locationCount)} of {data.locationCount}
                  <strong>Page {data.page} of {pageCount}</strong>
                </span>
                <div>
                  {data.page > 1 ? (
                    <Link className="super-admin-back-action" href={pageHref(data.page - 1)}>
                      Previous
                    </Link>
                  ) : (
                    <span className="super-admin-page-disabled">Previous</span>
                  )}
                  {data.page < pageCount ? (
                    <Link className="super-admin-primary-action" href={pageHref(data.page + 1)}>
                      Next
                    </Link>
                  ) : (
                    <span className="super-admin-page-disabled">Next</span>
                  )}
                </div>
              </nav>
            )}
          </>
        ) : (
          <div className="super-admin-records-empty">
            <MapPin aria-hidden="true" size={25} />
            <strong>No submitted locations found</strong>
            <span>New merchant KYC addresses will appear here.</span>
          </div>
        )}
      </section>
    </div>
  );
}
