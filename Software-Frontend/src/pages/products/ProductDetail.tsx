import { useMemo, useState } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import {
  ShoppingCart,
  Loader2,
  Check,
  Star,
  PackageX,
  FileText,
  MessageSquare,
  Minus,
  Plus,
} from "lucide-react";
import Button from "../../components/ui/Button";
import ProductGallery from "../../components/product/ProductGallery";
import ProductReviews from "../../components/product/ProductReviews";
import ProductCard from "../../components/product/ProductCard";
import MayAlsoLikeCard from "../../components/product/MayAlsoLikeCard";
import Reveal from "../../components/animations/Reveal";
import { useProduct } from "../../api/queries/useProducts";
import {
  useAllProducts,
  useProductsByCategory,
} from "../../api/queries/useProducts";
import { useAuthContext } from "../../lib/AuthContext";
import { cartService } from "../../api/services/cartService";
import { getErrorMessage } from "../../lib/api-client";
import { DescriptionSection } from "../../types/product";

type Tab = "description" | "reviews";

function tryParseSections(
  raw: string | null | undefined,
): DescriptionSection[] | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed.startsWith("[")) return null;
  try {
    const parsed = JSON.parse(trimmed);
    if (
      Array.isArray(parsed) &&
      parsed.every((s) => s && typeof s.type === "string")
    ) {
      return parsed as DescriptionSection[];
    }
    return null;
  } catch {
    return null;
  }
}

function SectionBlock({ section }: { section: DescriptionSection }) {
  if (section.type === "intro") {
    return (
      <div className="product-desc-intro">
        {section.title && <h2 className="product-desc-h2">{section.title}</h2>}
        {section.body && (
          <p className="product-desc-p whitespace-pre-line">{section.body}</p>
        )}
      </div>
    );
  }

  if (section.type === "features") {
    return (
      <div className="product-desc-features">
        {section.heading && (
          <h3 className="product-desc-h3">{section.heading}</h3>
        )}
        <ul className="product-desc-feature-list">
          {section.items.map((it, i) => (
            <li key={i} className="product-desc-feature-item">
              <div className="product-desc-feature-title">{it.title}</div>
              <div className="product-desc-feature-body whitespace-pre-line">
                {it.body}
              </div>
            </li>
          ))}
        </ul>
      </div>
    );
  }

  if (section.type === "requirements") {
    return (
      <div className="product-desc-reqs">
        {section.heading && (
          <h3 className="product-desc-h3">{section.heading}</h3>
        )}
        {section.intro && (
          <p className="product-desc-p whitespace-pre-line">{section.intro}</p>
        )}
        <ul className="product-desc-req-list">
          {section.items.map((it, i) => (
            <li key={i} className="product-desc-req-item">
              <span className="product-desc-req-label">{it.label}:</span>{" "}
              <span className="product-desc-req-value whitespace-pre-line">
                {it.value}
              </span>
            </li>
          ))}
        </ul>
      </div>
    );
  }

  if (section.type === "guide") {
    return (
      <div className="product-desc-guide">
        {section.heading && (
          <h3 className="product-desc-h3">{section.heading}</h3>
        )}
        <ol className="product-desc-steps">
          {section.steps.map((st, i) => (
            <li key={i} className="product-desc-step whitespace-pre-line">
              {st}
            </li>
          ))}
        </ol>
        {/* Italic note under activation guide */}
        <p className="italic text-xs text-muted mt-3">
          Activation usually completes in seconds.
        </p>
      </div>
    );
  }

  return null;
}

export default function ProductDetail() {
  const { slug = "" } = useParams<{ slug: string }>();
  const nav = useNavigate();
  const { isAuthenticated, showToast } = useAuthContext();
  const { data: product, isLoading, error } = useProduct(slug);

  const [adding, setAdding] = useState(false);
  const [added, setAdded] = useState(false);
  const [addError, setAddError] = useState("");
  const [tab, setTab] = useState<Tab>("description");
  const [quantity, setQuantity] = useState(1);
  const { data: allProductsPage } = useAllProducts(0, 50, "newest");

  const { data: categoryProductsPage } = useProductsByCategory(
    product?.categorySlug || "",
    0,
    20,
    "newest",
  );

  const parsedSections = useMemo(
    () => tryParseSections(product?.description),
    [product?.description],
  );

  const shortBullets = useMemo(() => {
    if (!product?.shortDescription) return [];
    return product.shortDescription
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean);
  }, [product?.shortDescription]);

  const mayAlsoLike = useMemo(() => {
    const list = allProductsPage?.content || [];
    const pool = list.filter((p) => p.id !== product?.id);
    if (pool.length === 0) return null;
    return pool[Math.floor(Math.random() * pool.length)];
  }, [allProductsPage, product?.id]);

  const relatedProducts = useMemo(() => {
    const list = categoryProductsPage?.content || [];
    return list.filter((p) => p.id !== product?.id).slice(0, 5);
  }, [categoryProductsPage, product?.id]);

  if (isLoading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <Loader2 className="w-7 h-7 text-brand animate-spin" />
      </div>
    );
  }

  if (error || !product) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center text-muted">
        <PackageX className="w-12 h-12 mb-3 text-gray-300" />
        <p className="font-semibold text-navy">Product not found</p>
        <Link to="/products" className="text-brand text-sm mt-2 hover:underline">
          ← Back to Products
        </Link>
      </div>
    );
  }

  const handleAddToCart = async () => {
    setAddError("");
    if ((product.availableKeys ?? 0) <= 0) {
      setAddError("This product is currently out of stock.");
      return;
    }
    if (!isAuthenticated) {
      nav("/login", { state: { from: `/product/${slug}` } });
      return;
    }

    setAdding(true);
    try {
      await cartService.add({ productId: product.id, quantity });
      setAdded(true);
      showToast("Added to cart");
      setTimeout(() => setAdded(false), 2000);
    } catch (e) {
      setAddError(getErrorMessage(e));
    } finally {
      setAdding(false);
    }
  };

  const price = product.price;
  const mrp = product.mrp;
  const outOfStock = (product.availableKeys ?? 0) <= 0;
  const categoryName = product.categoryName || "product";

  return (
    <div className="bg-white min-h-screen">
      {/* Breadcrumb */}
      <div className="max-w-7xl mx-auto px-4 py-4 text-xs text-muted">
        <Link to="/" className="hover:text-brand">
          Home
        </Link>
        <span className="mx-1.5">/</span>
        {product.categorySlug && (
          <>
            <Link
              to={`/products/category/${product.categorySlug}`}
              className="hover:text-brand"
            >
              {product.categoryName}
            </Link>
            <span className="mx-1.5">/</span>
          </>
        )}
        <span className="text-navy font-semibold">{product.title}</span>
      </div>

      {/* Main grid */}
      <div className="max-w-7xl mx-auto px-4 pb-12 grid md:grid-cols-2 gap-10">
        {/* Gallery */}
        <Reveal>
          <ProductGallery
            images={
              [product.thumbnailUrl, ...(product.images || [])].filter(
                Boolean,
              ) as string[]
            }
            alt={product.title}
          />
        </Reveal>

        {/* Details */}
        <Reveal delay={0.1}>
          <div className="lg:sticky lg:top-24">
            {/* Title */}
            <h1 className="text-2xl md:text-3xl font-bold text-navy leading-snug">
              {product.title}
            </h1>

            {/* Rating */}
            {product.ratingCount !== undefined && product.ratingCount > 0 && (
              <div className="flex items-center gap-2 mt-3">
                <div className="flex gap-0.5">
                  {[...Array(5)].map((_, i) => (
                    <Star
                      key={i}
                      size={14}
                      fill={
                        i < Math.round(product.ratingAvg || 0)
                          ? "#10B981"
                          : "transparent"
                      }
                      stroke={
                        i < Math.round(product.ratingAvg || 0)
                          ? "#10B981"
                          : "#CBD5E1"
                      }
                    />
                  ))}
                </div>
                <span className="text-sm text-muted">
                  {product.ratingAvg} ({product.ratingCount} reviews)
                </span>
              </div>
            )}

            {/* Price block */}
            <div className="mt-5 flex items-center gap-2 flex-wrap">
              {mrp && mrp > price && (
                <span className="text-sm text-gray-400 line-through">
                  ₹{mrp.toFixed(2)}
                </span>
              )}
              <span className="text-2xl font-extrabold text-blue-600">
                ₹{price.toFixed(2)}
              </span>
              <span className="text-base font-bold text-blue-600">
                Inc GST
              </span>
              {product.discountPercent && product.discountPercent > 0 && (
                <span className="bg-success text-white text-xs font-bold px-2.5 py-1 rounded-full ml-1">
                  {product.discountPercent}% OFF
                </span>
              )}
            </div>

            {/* Short description bullets */}
            {shortBullets.length > 0 && (
              <ul className="mt-4 space-y-1">
                {shortBullets.map((line, i) => (
                  <li
                    key={i}
                    className="flex items-start gap-2 text-[13px] text-black leading-snug"
                  >
                    <span className="mt-[7px] w-1.5 h-1.5 rounded-full bg-black shrink-0" />
                    <span>{line}</span>
                  </li>
                ))}
              </ul>
            )}

            {/* Qty + Add to cart */}
            <div className="mt-6 flex flex-col sm:flex-row gap-3">
              <div className="inline-flex items-center border-2 border-gray-200 rounded-xl overflow-hidden shrink-0">
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  disabled={quantity <= 1}
                  className="w-11 h-11 flex items-center justify-center text-navy hover:bg-soft disabled:opacity-40 disabled:cursor-not-allowed transition"
                  aria-label="Decrease quantity"
                >
                  <Minus size={16} />
                </button>
                <span className="w-12 text-center text-sm font-bold text-navy">
                  {quantity}
                </span>
                <button
                  type="button"
                  onClick={() => setQuantity((q) => q + 1)}
                  className="w-11 h-11 flex items-center justify-center text-navy hover:bg-soft transition"
                  aria-label="Increase quantity"
                >
                  <Plus size={16} />
                </button>
              </div>

              <Button
                fullWidth
                size="lg"
                loading={adding}
                onClick={handleAddToCart}
                disabled={outOfStock}
                variant={added ? "outline" : "primary"}
              >
                {outOfStock ? (
                  <>Out of Stock</>
                ) : added ? (
                  <>
                    <Check size={18} /> Added to Cart
                  </>
                ) : (
                  <>
                    <ShoppingCart size={18} /> Add to Cart
                  </>
                )}
              </Button>
            </div>

            {addError && <p className="text-xs text-danger mt-2">{addError}</p>}

            {/* Shop with peace of mind */}
            <div className="mt-8">
              <h3 className="text-sm font-bold text-navy mb-3">
                Shop with peace of mind
              </h3>
              <ul className="space-y-2">
                {[
                  "100% genuine license",
                  "Easy refunds and replacements",
                  "Quick technical support",
                ].map((line, i) => (
                  <li
                    key={i}
                    className="flex items-start gap-2 text-sm text-muted leading-relaxed"
                  >
                    <Check
                      size={14}
                      className="text-success shrink-0 mt-0.5"
                    />
                    <span>{line}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* You may also like */}
            {mayAlsoLike && (
              <div className="mt-8">
                <h3 className="text-sm font-bold text-navy mb-2">
                  You may also like
                </h3>
                <MayAlsoLikeCard
                  product={{
                    id: mayAlsoLike.id,
                    slug: mayAlsoLike.slug,
                    title: mayAlsoLike.title,
                    image: mayAlsoLike.thumbnailUrl,
                    mrp: mayAlsoLike.mrp,
                    price: mayAlsoLike.price,
                    availableKeys: mayAlsoLike.availableKeys,
                  }}
                />
              </div>
            )}
          </div>
        </Reveal>
      </div>

      {/* Tabs */}
      <div className="bg-soft">
        <div className="max-w-7xl mx-auto px-4">
          <div className="bg-white rounded-2xl border border-gray-100 p-2 flex gap-1 mb-5 max-w-md">
            <button
              onClick={() => setTab("description")}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition ${tab === "description"
                ? "bg-brand text-white shadow-md"
                : "text-navy hover:bg-soft"
                }`}
            >
              <FileText size={14} /> Description
            </button>
            <button
              onClick={() => setTab("reviews")}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition ${tab === "reviews"
                ? "bg-brand text-white shadow-md"
                : "text-navy hover:bg-soft"
                }`}
            >
              <MessageSquare size={14} /> Reviews
              {product.ratingCount !== undefined && product.ratingCount > 0 && (
                <span className="text-[10px] bg-white/30 px-1.5 py-0.5 rounded-full">
                  {product.ratingCount}
                </span>
              )}
            </button>
          </div>

          {tab === "description" && (
            <Reveal>
              <div className="bg-white rounded-2xl border border-gray-100 p-6 lg:p-8">
                {parsedSections && parsedSections.length > 0 ? (
                  <div className="product-desc space-y-8">
                    {parsedSections.map((s, i) => (
                      <SectionBlock key={i} section={s} />
                    ))}
                  </div>
                ) : product.description ? (
                  <div
                    className="text-sm text-navy leading-relaxed whitespace-pre-line"
                    dangerouslySetInnerHTML={{ __html: product.description }}
                  />
                ) : (
                  <p className="text-sm text-muted text-center py-6">
                    No description available.
                  </p>
                )}
              </div>
            </Reveal>
          )}

          {tab === "reviews" && (
            <Reveal>
              <ProductReviews productId={product.id} />
            </Reveal>
          )}
        </div>
      </div>

      {/* Need Help */}
      <div className="bg-white py-5 border-t border-gray-100">
        <div className="max-w-7xl mx-auto px-4">
          <Reveal>
            <div className="bg-white rounded-2xl border border-gray-100 p-6 lg:p-8">
              <h2 className="text-xl lg:text-2xl font-bold text-navy mb-3">
                Need Help?
              </h2>

              <p className="text-sm text-navy leading-relaxed mb-4">
                Our support team is ready to assist you with installation or
                activation. Furthermore, we guarantee a working product and
                responsive support whenever you need help.
              </p>

              <p className="italic text-xs text-muted leading-relaxed mb-6">
                Note: Please verify that your device, operating system and
                server environment meet all software requirements before
                purchasing. We do not accept returns for compatibility issues.
              </p>

              <p className="text-sm font-bold text-black">
                Need a different {categoryName} version?{" "}
                <Link
                  to={`/products/category/${product.categorySlug}`}
                  className="text-blue-600 hover:underline"
                >
                  Click here
                </Link>{" "}
                to explore our full {categoryName} collection.
              </p>
            </div>
          </Reveal>
        </div>
      </div>

      {/* Related products */}
      {relatedProducts.length > 0 && (
        <div className="bg-white py-12 border-t border-gray-100">
          <div className="max-w-7xl mx-auto px-4">
            <Reveal>
              <h2 className="text-xl lg:text-2xl font-bold text-navy mb-6">
                Related products
              </h2>
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
                {relatedProducts.map((p) => (
                  <ProductCard
                    key={p.id}
                    product={{
                      id: p.id,
                      slug: p.slug,
                      title: p.title,
                      image: p.thumbnailUrl || "",
                      mrp: p.mrp ?? undefined,
                      price: p.price,
                      hasVariants: p.hasVariants,
                      sale:
                        !!p.discountPercent && p.discountPercent > 0,
                      availableKeys: p.availableKeys,
                    }}
                  />
                ))}
              </div>
            </Reveal>
          </div>
        </div>
      )}
    </div>
  );
}