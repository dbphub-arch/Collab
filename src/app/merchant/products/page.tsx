"use client";

import { useEffect, useState } from "react";

type Category = { id: string; name: string };
type LeadTimeRule = { id: string; mode: "ROLLING" | "FIXED_DATES"; minLeadHours: number; fixedDates: string[] };
type Product = {
  id: string;
  name: string;
  description: string | null;
  price: number | string;
  available: boolean;
  categoryId: string | null;
  maxPerOrder: number | null;
  stockLimit: number | null;
  leadTimeRule: LeadTimeRule | null;
};

export default function MerchantProductsPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [editingLeadTime, setEditingLeadTime] = useState<string | null>(null);

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [price, setPrice] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [maxPerOrder, setMaxPerOrder] = useState("");
  const [newCategory, setNewCategory] = useState("");

  function reload() {
    fetch("/api/merchant/products")
      .then((r) => r.json())
      .then((d) => setProducts(d.products ?? []));
    fetch("/api/merchant/categories")
      .then((r) => r.json())
      .then((d) => setCategories(d.categories ?? []));
  }

  useEffect(reload, []);

  async function addCategory() {
    if (!newCategory.trim()) return;
    await fetch("/api/merchant/categories", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: newCategory }),
    });
    setNewCategory("");
    reload();
  }

  async function createProduct(e: React.FormEvent) {
    e.preventDefault();
    await fetch("/api/merchant/products", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name,
        description: description || undefined,
        price: Number(price),
        categoryId: categoryId || undefined,
        maxPerOrder: maxPerOrder ? Number(maxPerOrder) : undefined,
      }),
    });
    setName("");
    setDescription("");
    setPrice("");
    setCategoryId("");
    setMaxPerOrder("");
    setShowForm(false);
    reload();
  }

  async function toggleAvailable(p: Product) {
    await fetch(`/api/merchant/products/${p.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ available: !p.available }),
    });
    reload();
  }

  async function deleteProduct(id: string) {
    if (!confirm("Delete this product?")) return;
    await fetch(`/api/merchant/products/${id}`, { method: "DELETE" });
    reload();
  }

  return (
    <main className="grid gap-6">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold">Products</h1>
        <button className="btn-primary text-sm px-4 py-2" onClick={() => setShowForm((s) => !s)}>
          {showForm ? "Cancel" : "+ Add product"}
        </button>
      </div>

      <div className="card p-4">
        <p className="label mb-2">Categories</p>
        <div className="flex flex-wrap gap-2 mb-3">
          {categories.map((c) => (
            <span key={c.id} className="badge bg-slate-100 text-slate-600">
              {c.name}
            </span>
          ))}
        </div>
        <div className="flex gap-2">
          <input className="input" placeholder="New category name" value={newCategory} onChange={(e) => setNewCategory(e.target.value)} />
          <button className="btn-secondary shrink-0" onClick={addCategory}>
            Add
          </button>
        </div>
      </div>

      {showForm && (
        <form onSubmit={createProduct} className="card p-4 grid gap-3">
          <input className="input" placeholder="Product name" value={name} onChange={(e) => setName(e.target.value)} required />
          <textarea className="input" placeholder="Description" rows={2} value={description} onChange={(e) => setDescription(e.target.value)} />
          <div className="grid grid-cols-2 gap-3">
            <input className="input" type="number" step="0.01" min="0" placeholder="Price" value={price} onChange={(e) => setPrice(e.target.value)} required />
            <input className="input" type="number" min="1" placeholder="Max per order (optional)" value={maxPerOrder} onChange={(e) => setMaxPerOrder(e.target.value)} />
          </div>
          <select className="input" value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
            <option value="">No category</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <button className="btn-primary" type="submit">
            Save product
          </button>
        </form>
      )}

      <div className="grid gap-3">
        {products.map((p) => (
          <div key={p.id} className="card p-4">
            <div className="flex items-start justify-between">
              <div>
                <p className="font-semibold">{p.name}</p>
                <p className="text-sm text-slate-500">${Number(p.price).toFixed(2)}</p>
                {p.leadTimeRule && (
                  <p className="text-xs text-brand-600 mt-1">
                    Override: {p.leadTimeRule.mode === "ROLLING" ? `${p.leadTimeRule.minLeadHours}h lead time` : "Fixed date(s)"}
                  </p>
                )}
              </div>
              <div className="flex flex-col items-end gap-2">
                <label className="flex items-center gap-1 text-xs text-slate-500">
                  <input type="checkbox" checked={p.available} onChange={() => toggleAvailable(p)} />
                  Available
                </label>
                <div className="flex gap-2 text-xs">
                  <button className="text-brand-600" onClick={() => setEditingLeadTime(editingLeadTime === p.id ? null : p.id)}>
                    Lead time
                  </button>
                  <button className="text-red-500" onClick={() => deleteProduct(p.id)}>
                    Delete
                  </button>
                </div>
              </div>
            </div>
            {editingLeadTime === p.id && <ProductLeadTimeEditor productId={p.id} rule={p.leadTimeRule} onSaved={reload} />}
          </div>
        ))}
        {products.length === 0 && <p className="text-slate-400 text-sm">No products yet — add your first one above.</p>}
      </div>
    </main>
  );
}

function ProductLeadTimeEditor({ productId, rule, onSaved }: { productId: string; rule: LeadTimeRule | null; onSaved: () => void }) {
  const [mode, setMode] = useState<"ROLLING" | "FIXED_DATES">(rule?.mode ?? "ROLLING");
  const [hours, setHours] = useState(rule?.minLeadHours ?? 24);
  const [dates, setDates] = useState(rule?.fixedDates?.map((d) => d.slice(0, 10)).join(", ") ?? "");
  const [saving, setSaving] = useState(false);

  async function save() {
    setSaving(true);
    await fetch(`/api/merchant/products/${productId}/leadtime`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        mode,
        minLeadHours: hours,
        fixedDates: dates
          .split(",")
          .map((d) => d.trim())
          .filter(Boolean),
      }),
    });
    setSaving(false);
    onSaved();
  }

  async function clearOverride() {
    await fetch(`/api/merchant/products/${productId}/leadtime`, { method: "DELETE" });
    onSaved();
  }

  return (
    <div className="mt-3 border-t border-slate-100 pt-3 grid gap-2">
      <p className="text-xs text-slate-400">Overrides the store-wide lead-time rule for this product only.</p>
      <div className="flex gap-2">
        <button className={`btn text-xs px-3 py-1.5 ${mode === "ROLLING" ? "bg-brand-600 text-white" : "bg-slate-100"}`} onClick={() => setMode("ROLLING")}>
          Rolling window
        </button>
        <button className={`btn text-xs px-3 py-1.5 ${mode === "FIXED_DATES" ? "bg-brand-600 text-white" : "bg-slate-100"}`} onClick={() => setMode("FIXED_DATES")}>
          Fixed date(s)
        </button>
      </div>
      {mode === "ROLLING" ? (
        <input className="input" type="number" min={24} value={hours} onChange={(e) => setHours(Number(e.target.value))} />
      ) : (
        <input className="input" placeholder="YYYY-MM-DD, YYYY-MM-DD" value={dates} onChange={(e) => setDates(e.target.value)} />
      )}
      <div className="flex gap-2">
        <button className="btn-primary text-xs px-3 py-1.5" disabled={saving} onClick={save}>
          Save override
        </button>
        {rule && (
          <button className="btn-secondary text-xs px-3 py-1.5" onClick={clearOverride}>
            Remove override
          </button>
        )}
      </div>
    </div>
  );
}
