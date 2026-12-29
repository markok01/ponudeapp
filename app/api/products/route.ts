import { NextRequest, NextResponse } from "next/server";
import { isOrgResponse, requireOrganizationId, requireStaffOrganization } from "@/lib/org-session";
import {
  createProduct,
  getListCategories,
  getListProducts,
} from "@/services/products";
import { getActivePriceList, getPriceListById, listPriceLists } from "@/services/price-list";

export async function GET(request: NextRequest) {
  try {
    const ctx = await requireOrganizationId(request);
    if (isOrgResponse(ctx)) return ctx;

    const { searchParams } = new URL(request.url);
    const search = searchParams.get("search") ?? undefined;
    const category = searchParams.get("category") ?? undefined;
    const includeInactive = searchParams.get("all") === "1";
    const page = Number(searchParams.get("page") ?? "1");
    const pageSize = Number(searchParams.get("pageSize") ?? "100");
    const rawList = searchParams.get("priceListId");
    const requested = rawList ? Number(rawList) : NaN;

    /* Traženi cenovnik, inače aktivan, inače bilo koji. */
    const list = Number.isFinite(requested)
      ? await getPriceListById(ctx.organizationId, requested)
      : await getActivePriceList(ctx.organizationId);
    let listId = list && !list.archived ? list.id : null;
    if (!listId && !(requested > 0)) {
      const active = Number.isFinite(requested)
        ? await getActivePriceList(ctx.organizationId)
        : null;
      listId = active?.id ?? (await listPriceLists(ctx.organizationId))[0]?.id ?? null;
    }

    const [result, categories] = await Promise.all([
      getListProducts(ctx.organizationId, listId, {
        search,
        category,
        includeInactive,
        page: Number.isFinite(page) ? page : 1,
        pageSize: Number.isFinite(pageSize) ? pageSize : 100,
      }),
      getListCategories(ctx.organizationId, listId),
    ]);

    return NextResponse.json({
      ...result,
      categories,
      priceList: list
        ? {
            id: list.id,
            name: list.name,
            template: list.template,
            active: list.active,
          }
        : null,
    });
  } catch (error) {
    console.error("GET /api/products", error);
    return NextResponse.json(
      { error: "Greška pri učitavanju proizvoda" },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const ctx = await requireStaffOrganization(request);
    if (isOrgResponse(ctx)) return ctx;

    const body = await request.json();
    const { sku, name, category, price, pdv_percent, measure_unit, active, priceListId } =
      body as {
        sku?: string;
        name?: string;
        category?: string;
        price?: number;
        pdv_percent?: number;
        measure_unit?: string;
        active?: boolean;
        priceListId?: number;
      };

    if (!name?.trim() || price == null) {
      return NextResponse.json(
        { error: "Naziv i cena su obavezni" },
        { status: 400 },
      );
    }

    const product = await createProduct(ctx.organizationId, {
      sku: sku ?? "",
      name,
      category,
      price: Number(price),
      pdv_percent: pdv_percent != null ? Number(pdv_percent) : 20,
      measure_unit,
      active,
      price_list_id: Number.isFinite(Number(priceListId)) ? Number(priceListId) : undefined,
    });

    return NextResponse.json(product, { status: 201 });
  } catch (error: unknown) {
    console.error("POST /api/products", error);
    const message =
      error && typeof error === "object" && "code" in error && error.code === "ER_DUP_ENTRY"
        ? "SKU već postoji u ovom cenovniku"
        : error instanceof Error
          ? error.message
          : "Greška pri kreiranju proizvoda";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
