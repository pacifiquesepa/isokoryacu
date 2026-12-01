import assert from "node:assert/strict";
import test from "node:test";
import { PhotonGeocodingError, parsePhotonCoordinates } from "./photon";

test("parses a Photon result for Rwanda as latitude and longitude", () => {
  const coordinates = parsePhotonCoordinates({
    features: [
      {
        type: "Feature",
        properties: { countrycode: "RW", name: "Kigali" },
        geometry: { type: "Point", coordinates: [30.0619, -1.9441] },
      },
    ],
  });

  assert.deepEqual(coordinates, { latitude: -1.9441, longitude: 30.0619 });
});

test("does not accept results outside Rwanda", () => {
  const coordinates = parsePhotonCoordinates({
    features: [
      {
        properties: { countrycode: "UG" },
        geometry: { coordinates: [32.58, 0.34] },
      },
    ],
  });

  assert.equal(coordinates, null);
});

test("rejects malformed or out-of-range Photon coordinates", () => {
  assert.throws(
    () =>
      parsePhotonCoordinates({
        features: [
          {
            properties: { countrycode: "RW" },
            geometry: { coordinates: [30.06, 95] },
          },
        ],
      }),
    (error: unknown) =>
      error instanceof PhotonGeocodingError &&
      error.reason === "invalid_response",
  );
});
