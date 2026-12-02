"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { useToastStatus } from "@/components/shared/toast-provider";

type Address = {
  id: string;
  label: "home" | "work" | "other";
  fullName: string;
  phone: string;
  country: string;
  province: string;
  district: string;
  sector: string;
  cell: string;
  village: string;
  streetAddress: string;
  latitude: number | null;
  longitude: number | null;
  isDefault: boolean;
};

export default function AddressManager({
  addresses,
  address,
}: {
  addresses: Address[];
  address?: Address;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  useToastStatus(error, notice);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const latitude = String(formData.get("latitude") ?? "").trim();
    const longitude = String(formData.get("longitude") ?? "").trim();
    setBusy(true);
    setError("");
    setNotice("");
    const body = {
      label: String(formData.get("label") ?? "home"),
      fullName: String(formData.get("fullName") ?? "").trim(),
      phone: String(formData.get("phone") ?? "").trim(),
      country: String(formData.get("country") ?? "").trim(),
      province: String(formData.get("province") ?? "").trim(),
      district: String(formData.get("district") ?? "").trim(),
      sector: String(formData.get("sector") ?? "").trim(),
      cell: String(formData.get("cell") ?? "").trim(),
      village: String(formData.get("village") ?? "").trim(),
      streetAddress: String(formData.get("streetAddress") ?? "").trim(),
      latitude: latitude ? Number(latitude) : null,
      longitude: longitude ? Number(longitude) : null,
      isDefault: formData.get("isDefault") === "on",
    };
    try {
      const response = await fetch(
        address
          ? `/api/account/addresses/${encodeURIComponent(address.id)}`
          : "/api/account/addresses",
        {
          method: address ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        },
      );
      const result = await response.json().catch(() => null) as { error?: string } | null;
      if (!response.ok) throw new Error(result?.error ?? "Address could not be saved.");
      setNotice(address ? "Address updated." : "Address added.");
      router.refresh();
      if (!address) router.push("/account/addresses");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Address could not be saved.");
    } finally {
      setBusy(false);
    }
  }

  async function setDefault(addressId: string) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch(
        `/api/account/addresses/${encodeURIComponent(addressId)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "set-default" }),
        },
      );
      if (!response.ok) throw new Error("Default address could not be changed.");
      setNotice("Default address updated.");
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Default address could not be changed.");
    } finally {
      setBusy(false);
    }
  }

  async function remove(addressId: string) {
    if (!window.confirm("Delete this address?")) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch(
        `/api/account/addresses/${encodeURIComponent(addressId)}`,
        { method: "DELETE" },
      );
      if (!response.ok) throw new Error("Address could not be deleted.");
      setNotice("Address deleted.");
      router.refresh();
      router.push("/account/addresses");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Address could not be deleted.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="customer-address-manager">
      {address ? (
        <form className="customer-address-form" onSubmit={submit}>
          <AddressFields address={address} />
          <div className="customer-account-form-footer">
            <button disabled={busy} type="submit">{busy ? "Saving…" : "Save address"}</button>
            <button disabled={busy} onClick={() => void remove(address.id)} type="button">
              Delete
            </button>
          </div>
        </form>
      ) : (
        <>
          <div className="customer-address-list">
            {addresses.map((item) => (
              <article className="customer-address-card" key={item.id}>
                <div>
                  <span className="customer-address-label">{item.label}</span>
                  {item.isDefault && <span className="customer-address-default">Default</span>}
                </div>
                <h2>{item.fullName}</h2>
                <p>{item.phone}</p>
                <p>{[item.streetAddress, item.village, item.cell, item.sector, item.district, item.province, item.country].filter(Boolean).join(", ")}</p>
                <div className="customer-wishlist-actions">
                  <Link className="customer-order-view" href={`/account/addresses/${encodeURIComponent(item.id)}`}>
                    View / Edit
                  </Link>
                  {!item.isDefault && (
                    <button className="customer-order-view" disabled={busy} onClick={() => void setDefault(item.id)} type="button">
                      Set default
                    </button>
                  )}
                  <button className="customer-order-view" disabled={busy} onClick={() => void remove(item.id)} type="button">
                    Delete
                  </button>
                </div>
              </article>
            ))}
          </div>
          <section className="customer-account-card">
            <div className="customer-account-card-heading">
              <h2>Add new address</h2>
              <p>Use the Rwanda location hierarchy and include coordinates if available.</p>
            </div>
            <form className="customer-address-form" onSubmit={submit}>
              <AddressFields />
              <div className="customer-account-form-footer">
                <button disabled={busy} type="submit">{busy ? "Saving…" : "Add address"}</button>
              </div>
            </form>
          </section>
        </>
      )}
    </div>
  );
}

function AddressFields({ address }: { address?: Address }) {
  return (
    <div className="customer-account-form-grid">
      <label>
        Address type
        <select defaultValue={address?.label ?? "home"} name="label">
          <option value="home">Home</option>
          <option value="work">Work</option>
          <option value="other">Other</option>
        </select>
      </label>
      <label>
        Full name
        <input defaultValue={address?.fullName ?? ""} maxLength={100} minLength={2} name="fullName" required />
      </label>
      <label>
        Phone number
        <input autoComplete="tel" defaultValue={address?.phone ?? ""} maxLength={32} minLength={8} name="phone" required type="tel" />
      </label>
      <label>
        Country
        <input defaultValue={address?.country ?? "Rwanda"} maxLength={80} minLength={2} name="country" required />
      </label>
      <label>
        Province
        <input defaultValue={address?.province ?? ""} maxLength={120} minLength={2} name="province" required />
      </label>
      <label>
        District
        <input defaultValue={address?.district ?? ""} maxLength={120} minLength={2} name="district" required />
      </label>
      <label>
        Sector
        <input defaultValue={address?.sector ?? ""} maxLength={120} minLength={2} name="sector" required />
      </label>
      <label>
        Cell
        <input defaultValue={address?.cell ?? ""} maxLength={120} minLength={2} name="cell" required />
      </label>
      <label>
        Village
        <input defaultValue={address?.village ?? ""} maxLength={120} minLength={2} name="village" required />
      </label>
      <label>
        Street / house number
        <input defaultValue={address?.streetAddress ?? ""} maxLength={500} minLength={3} name="streetAddress" required />
      </label>
      <label>
        Latitude
        <input defaultValue={address?.latitude ?? ""} max="90" min="-90" name="latitude" step="any" type="number" />
      </label>
      <label>
        Longitude
        <input defaultValue={address?.longitude ?? ""} max="180" min="-180" name="longitude" step="any" type="number" />
      </label>
      <label className="customer-address-default-toggle">
        <input defaultChecked={address?.isDefault ?? false} name="isDefault" type="checkbox" />
        Set as default address
      </label>
    </div>
  );
}
