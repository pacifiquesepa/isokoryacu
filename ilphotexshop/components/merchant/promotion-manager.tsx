"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

async function postJson(url: string, body: object, method = "POST") {
  const response = await fetch(url, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const result = (await response.json().catch(() => null)) as
    | { error?: string }
    | null;
  if (!response.ok) throw new Error(result?.error || "Action failed.");
}

function StatusToggle({
  kind,
  id,
  status,
}: {
  kind: "coupon" | "campaign" | "banner";
  id: string;
  status: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const nextStatus = status === "active" ? "paused" : "active";

  async function toggle() {
    setBusy(true);
    setError("");
    try {
      await postJson(
        `/api/seller/marketing/${kind === "coupon" ? "coupons" : kind === "campaign" ? "campaigns" : "banners"}`,
        { id, status: nextStatus },
        "PATCH",
      );
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Status could not be updated.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <span className="merchant-resolution-actions">
      <button className="merchant-table-action" disabled={busy} onClick={toggle} type="button">
        {busy ? "Saving…" : status === "active" ? "Pause" : "Activate"}
      </button>
      {error && <span className="merchant-form-error">{error}</span>}
    </span>
  );
}

export function MerchantCouponManager() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    const form = new FormData(event.currentTarget);
    try {
      await postJson("/api/seller/marketing/coupons", {
        code: String(form.get("code") ?? "").toUpperCase(),
        name: String(form.get("name") ?? ""),
        description: String(form.get("description") ?? "") || undefined,
        discountType: form.get("discountType"),
        discountValue: Number(form.get("discountValue")),
        minimumSubtotal: Number(form.get("minimumSubtotal") || 0),
        maximumDiscount: form.get("maximumDiscount") ? Number(form.get("maximumDiscount")) : null,
        usageLimit: form.get("usageLimit") ? Number(form.get("usageLimit")) : null,
        perUserLimit: Number(form.get("perUserLimit") || 1),
        startsAt: new Date(String(form.get("startsAt"))).toISOString(),
        endsAt: new Date(String(form.get("endsAt"))).toISOString(),
      });
      event.currentTarget.reset();
      setMessage("Coupon created.");
      router.refresh();
    } catch (caught) {
      setMessage(caught instanceof Error ? caught.message : "Coupon could not be created.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="merchant-form-grid" onSubmit={submit}>
      <label><span>Code</span><input name="code" required minLength={3} maxLength={64} pattern="[A-Za-z0-9_-]+" /></label>
      <label><span>Name</span><input name="name" required minLength={2} maxLength={160} /></label>
      <label><span>Description</span><input name="description" maxLength={500} /></label>
      <label><span>Discount type</span><select name="discountType"><option value="percentage">Percentage</option><option value="fixed_amount">Fixed amount</option></select></label>
      <label><span>Discount value</span><input name="discountValue" required min={1} max={100000000} type="number" /></label>
      <label><span>Minimum subtotal</span><input name="minimumSubtotal" min={0} type="number" defaultValue={0} /></label>
      <label><span>Maximum discount</span><input name="maximumDiscount" min={1} type="number" /></label>
      <label><span>Usage limit</span><input name="usageLimit" min={1} type="number" /></label>
      <label><span>Per-user limit</span><input name="perUserLimit" min={1} type="number" defaultValue={1} /></label>
      <label><span>Starts at</span><input name="startsAt" required type="datetime-local" /></label>
      <label><span>Ends at</span><input name="endsAt" required type="datetime-local" /></label>
      <div className="merchant-form-actions">
        <button className="merchant-primary-action" disabled={busy} type="submit">{busy ? "Saving…" : "Create coupon"}</button>
        {message && <span className="merchant-form-success">{message}</span>}
      </div>
    </form>
  );
}

export function MerchantCampaignManager() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    const form = new FormData(event.currentTarget);
    try {
      await postJson("/api/seller/marketing/campaigns", {
        name: String(form.get("name") ?? ""),
        description: String(form.get("description") ?? "") || undefined,
        kind: form.get("kind"),
        status: form.get("status"),
        startsAt: new Date(String(form.get("startsAt"))).toISOString(),
        endsAt: new Date(String(form.get("endsAt"))).toISOString(),
      });
      event.currentTarget.reset();
      setMessage("Campaign created.");
      router.refresh();
    } catch (caught) {
      setMessage(caught instanceof Error ? caught.message : "Campaign could not be created.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <form className="merchant-form-grid" onSubmit={submit}>
      <label><span>Name</span><input name="name" required minLength={2} maxLength={160} /></label>
      <label><span>Description</span><input name="description" maxLength={1000} /></label>
      <label><span>Type</span><select name="kind"><option value="discount">Discount</option><option value="special_offer">Special offer</option><option value="seasonal">Seasonal</option><option value="featured">Featured</option></select></label>
      <label><span>Status</span><select name="status"><option value="draft">Draft</option><option value="scheduled">Scheduled</option><option value="active">Active</option><option value="paused">Paused</option></select></label>
      <label><span>Starts at</span><input name="startsAt" required type="datetime-local" /></label>
      <label><span>Ends at</span><input name="endsAt" required type="datetime-local" /></label>
      <div className="merchant-form-actions"><button className="merchant-primary-action" disabled={busy} type="submit">{busy ? "Saving…" : "Create campaign"}</button>{message && <span className="merchant-form-success">{message}</span>}</div>
    </form>
  );
}

export function MerchantBannerManager() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    const form = new FormData(event.currentTarget);
    try {
      await postJson("/api/seller/marketing/banners", {
        title: String(form.get("title") ?? ""),
        subtitle: String(form.get("subtitle") ?? "") || undefined,
        imageUrl: String(form.get("imageUrl") ?? ""),
        hrefUrl: String(form.get("hrefUrl") ?? "") || null,
        placement: form.get("placement"),
        status: form.get("status"),
        position: Number(form.get("position") || 0),
        startsAt: new Date(String(form.get("startsAt"))).toISOString(),
        endsAt: new Date(String(form.get("endsAt"))).toISOString(),
      });
      event.currentTarget.reset();
      setMessage("Banner created.");
      router.refresh();
    } catch (caught) {
      setMessage(caught instanceof Error ? caught.message : "Banner could not be created.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <form className="merchant-form-grid" onSubmit={submit}>
      <label><span>Title</span><input name="title" required minLength={2} maxLength={160} /></label>
      <label><span>Subtitle</span><input name="subtitle" maxLength={500} /></label>
      <label><span>Image URL</span><input name="imageUrl" required type="url" maxLength={2048} /></label>
      <label><span>Link URL</span><input name="hrefUrl" type="url" maxLength={2048} /></label>
      <label><span>Placement</span><select name="placement"><option value="homepage">Homepage</option><option value="category">Category</option><option value="checkout">Checkout</option></select></label>
      <label><span>Status</span><select name="status"><option value="draft">Draft</option><option value="scheduled">Scheduled</option><option value="active">Active</option><option value="paused">Paused</option></select></label>
      <label><span>Position</span><input name="position" min={0} max={100} type="number" defaultValue={0} /></label>
      <label><span>Starts at</span><input name="startsAt" required type="datetime-local" /></label>
      <label><span>Ends at</span><input name="endsAt" required type="datetime-local" /></label>
      <div className="merchant-form-actions"><button className="merchant-primary-action" disabled={busy} type="submit">{busy ? "Saving…" : "Create banner"}</button>{message && <span className="merchant-form-success">{message}</span>}</div>
    </form>
  );
}

export function MerchantProductDiscountManager({
  products,
}: {
  products: { id: string; name: string; price: number; previousPrice: number | null }[];
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    const form = new FormData(event.currentTarget);
    try {
      await postJson(
        `/api/seller/products/${encodeURIComponent(String(form.get("productId")))}/discount`,
        { salePrice: form.get("salePrice") ? Number(form.get("salePrice")) : null },
        "PATCH",
      );
      event.currentTarget.reset();
      setMessage("Product discount updated.");
      router.refresh();
    } catch (caught) {
      setMessage(caught instanceof Error ? caught.message : "Discount could not be updated.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <form className="merchant-form-grid" onSubmit={submit}>
      <label>
        <span>Product</span>
        <select name="productId" required>
          <option value="">Select product</option>
          {products.map((product) => (
            <option key={product.id} value={product.id}>
              {product.name} · {product.previousPrice ? `${product.price.toLocaleString("en-RW")} sale / ${product.previousPrice.toLocaleString("en-RW")} regular` : `${product.price.toLocaleString("en-RW")} RWF`}
            </option>
          ))}
        </select>
      </label>
      <label><span>Sale price</span><input name="salePrice" min={1} type="number" placeholder="Leave blank to remove discount" /></label>
      <div className="merchant-form-actions">
        <button className="merchant-primary-action" disabled={busy} type="submit">{busy ? "Saving…" : "Update discount"}</button>
        {message && <span className="merchant-form-success">{message}</span>}
      </div>
    </form>
  );
}

export { StatusToggle as MerchantMarketingStatusToggle };
