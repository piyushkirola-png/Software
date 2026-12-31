import { ShoppingCart, Check, Loader2 } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { useState } from "react";
import { useAuthContext } from "../../lib/AuthContext";
import { useAddToCart } from "../../api/mutations/cartMutations";
import { notify } from "../ui/toast";
import { getErrorMessage } from "../../lib/api-client";
import { resolveImageUrl } from "../../lib/upload";

export interface MayAlsoLikeProduct {
    id: number;
    slug: string;
    title: string;
    image?: string | null;
    mrp?: number | null;
    price: number;
    availableKeys?: number;
}

interface Props {
    product: MayAlsoLikeProduct;
}

export default function MayAlsoLikeCard({ product }: Props) {
    const nav = useNavigate();
    const { isAuthenticated } = useAuthContext();
    const addToCart = useAddToCart();
    const [added, setAdded] = useState(false);

    const outOfStock = (product.availableKeys ?? 0) <= 0;

    const handleAdd = async () => {
        if (!isAuthenticated) {
            nav("/login", { state: { from: `/product/${product.slug}` } });
            return;
        }
        try {
            await addToCart.mutateAsync({ productId: product.id, quantity: 1 });
            setAdded(true);
            notify.success("Added to cart");
            setTimeout(() => setAdded(false), 2000);
        } catch (e) {
            notify.error(getErrorMessage(e));
        }
    };

    return (
        <div className="bg-white rounded-2xl border border-gray-100 p-4 sm:p-5 flex flex-col sm:flex-row items-center gap-4">
            {/* Image */}
            <Link
                to={`/product/${product.slug}`}
                className="w-24 h-24 shrink-0 rounded-xl bg-soft border border-gray-100 overflow-hidden flex items-center justify-center"
            >
                <img
                    src={resolveImageUrl(product.image)}
                    alt={product.title}
                    className="max-h-full max-w-full object-contain p-2"
                />
            </Link>

            {/* Info */}
            <div className="flex-1 min-w-0 text-center sm:text-left">
                <Link
                    to={`/product/${product.slug}`}
                    className="font-semibold text-navy text-sm leading-snug hover:text-brand line-clamp-2 transition-colors"
                >
                    {product.title}
                </Link>

                <div className="mt-2 flex items-baseline gap-2 justify-center sm:justify-start whitespace-nowrap">
                    {product.mrp && product.mrp > product.price && (
                        <span className="text-xs text-gray-400 line-through">
                            ₹{product.mrp.toFixed(2)}
                        </span>
                    )}
                    <span className="text-sm font-extrabold text-blue-600">
                        ₹{product.price.toFixed(2)}
                    </span>
                    <span className="text-[10px] font-bold text-blue-600">
                        Inc GST
                    </span>
                </div>
            </div>

            {/* Add to Cart */}
            <div className="w-full sm:w-auto shrink-0">
                <button
                    onClick={handleAdd}
                    disabled={addToCart.isPending || outOfStock}
                    className={`w-full sm:w-auto inline-flex items-center justify-center gap-2 font-bold text-xs px-4 py-2.5 rounded-xl transition ${outOfStock
                            ? "bg-gray-200 text-gray-500 cursor-not-allowed"
                            : added
                                ? "bg-success text-white"
                                : "bg-brand hover:bg-brand-dark text-white"
                        } disabled:opacity-60`}
                >
                    {outOfStock ? (
                        <>OUT OF STOCK</>
                    ) : addToCart.isPending ? (
                        <Loader2 size={14} className="animate-spin" />
                    ) : added ? (
                        <>
                            <Check size={14} /> ADDED
                        </>
                    ) : (
                        <>
                            <ShoppingCart size={14} /> ADD TO CART
                        </>
                    )}
                </button>
            </div>
        </div>
    );
}