/** A card as somebody would copy it from a page or from an assistant. */
export const htmlCard = (color: string, width: number): string =>
  `<style>
  .card { width: ${String(width)}px; padding: 20px; border-radius: 12px; background: #fffbeb; font-family: sans-serif; }
  .card h2 { margin: 0 0 8px; font-size: 20px; }
  .card p { margin: 0 0 16px; }
  .card button { padding: 8px 16px; border: 0; border-radius: 8px; background: ${color}; color: #fff; font-size: 14px; }
</style>
<div class="card"><h2>Tea of the month</h2><p>Roasted leaves from Uji.</p><button>Order</button></div>`;
