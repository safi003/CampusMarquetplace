import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  CalendarDays,
  Image as ImageIcon,
  MapPin,
  MessageCircle,
} from "lucide-react";
import BuyButton from "@/components/buy-button";
import ReservedNotice from "@/components/reserved-notice";
import { Product } from "@/types/product";
import { formatPrice, formatDate } from "@/lib/format-price";
import { Button } from "@/components/ui/button";
import WishlistButton from "@/components/wishlistButton";
import { DeleteProductButton } from "@/components/delete-product-button";
import { EditProductButton } from "@/components/edit-product-button";
import RatingSummary from "@/components/rating-summary";
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
} from "@/components/ui/carousel";

interface Review {
  id: number;
  rating: number;
  comment: string | null;
  createdAt: string;
  reviewer: { id: number; name: string };
}

interface ReviewsData {
  reviews: Review[];
  averageRating: number;
  totalReviews: number;
}

async function getProduct(id: string): Promise<Product | null> {
  const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/products/${id}`, {
    cache: "no-store",
  });

  if (res.status === 404) {
    return null;
  }

  if (!res.ok) {
    throw new Error("Erreur lors du chargement du produit");
  }

  return res.json();
}

async function getReviews(id: string): Promise<ReviewsData> {
  const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/reviews/${id}`, {
    cache: "no-store",
  });
  if (!res.ok) return { reviews: [], averageRating: 0, totalReviews: 0 };
  return res.json();
}

export default async function ProductDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const product = await getProduct(id);

  if (!product) {
    notFound();
  }

  const reviewsData = await getReviews(String(product.seller.id));
  const similarRes = await fetch(
    `${process.env.NEXT_PUBLIC_API_URL}/products?categoryId=${product.category.id}`,
    { cache: "no-store" },
  );
  const similarData = similarRes.ok ? await similarRes.json() : [];
  const similarProducts = (Array.isArray(similarData) ? similarData : [])
    .filter((p: Product) => p.id !== product.id && p.status === "AVAILABLE")
    .slice(0, 4);

  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-6 pb-28 sm:px-6 lg:px-8 lg:py-10">
      <Link
        href="/"
        className="mb-6 inline-flex items-center gap-2 rounded-lg text-sm font-medium text-muted-foreground transition-colors hover:text-primary"
      >
        <ArrowLeft className="h-4 w-4" />
        Retour
      </Link>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.35fr)_minmax(320px,0.8fr)] lg:gap-10">
        <div className="min-w-0 space-y-6">
          <div className="overflow-hidden rounded-3xl border border-border bg-muted">
            {product.images.length > 0 ? (
              <Carousel className="w-full">
                <CarouselContent>
                  {product.images.map((img) => (
                    <CarouselItem key={img.id}>
                      <div className="flex aspect-[4/3] items-center justify-center bg-muted sm:aspect-[16/11]">
                        <img
                          src={`${process.env.NEXT_PUBLIC_API_URL?.replace(/\/api\/?$/, "")}/${img.url}`}
                          alt={product.name}
                          className="h-full w-full object-contain"
                        />
                      </div>
                    </CarouselItem>
                  ))}
                </CarouselContent>
                {product.images.length > 1 && (
                  <>
                    <CarouselPrevious className="left-3" />
                    <CarouselNext className="right-3" />
                  </>
                )}
              </Carousel>
            ) : (
              <div className="flex aspect-[4/3] flex-col items-center justify-center gap-3 text-muted-foreground sm:aspect-[16/11]">
                <ImageIcon className="h-10 w-10" />
                <span className="text-sm">Aucune image disponible</span>
              </div>
            )}
          </div>

          <section >
            <div className="space-y-2">
              <h1 className="text-xl font-bold leading-tight tracking-tight sm:text-3xl">
                {product.name}
              </h1>
              <p className="text-xl font-bold text-primary">
                {formatPrice(product.price, product.currency)}
              </p>
            </div>

            <div className="border-t border-border pt-5">
              <h2 className="text-lg font-semibold">Description</h2>
              <p className="mt-2 whitespace-pre-line leading-7 text-muted-foreground">
                {product.description}
              </p>
            </div>

            <div className="border-t border-border pt-5">
              <div className="flex items-start gap-3">
                <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
                <div>
                  <p className="text-sm font-medium">Adress</p>
                  <p className="mt-0.5 text-sm text-muted-foreground">
                    {product.address}
                  </p>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-3 border-t border-border pt-4">
              <WishlistButton productId={product.id} />
              <DeleteProductButton
                productId={product.id}
                sellerId={product.seller.id}
              />
              <EditProductButton
                productId={product.id}
                sellerId={product.seller.id}
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 mt-2">
              <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                <CalendarDays className="h-3.5 w-3.5 " />
                  Publié le {formatDate(product.createdAt)}
                </span>
            </div>
          </section>
        </div>

        <aside className="min-w-0 ">
          <div className="space-y-4 rounded-3xl border border-border bg-card p-5 shadow-sm sm:p-6">
            <Link
              href={`/sellers/${product.seller.id}`}
              className="flex items-center gap-3 rounded-xl border border-border p-3 transition-colors hover:bg-muted"
            >
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary/10 font-semibold text-primary">
                {product.seller.name.charAt(0).toUpperCase()}
              </div>
              <div className="min-w-0">
                <p className="text-xs text-muted-foreground">Vendu par</p>
                <p className="truncate text-sm font-semibold">
                  {product.seller.name}
                </p>
                <RatingSummary
                  averageRating={reviewsData.averageRating}
                  totalReviews={reviewsData.totalReviews}
                />
              </div>
            </Link>

            <div className="hidden flex-col gap-2.5 border-t border-border pt-4 md:flex">
              <p className="text-sm font-semibold">Contacter le vendeur</p>
              {product.status === "SOLD" ? (
                <div className="rounded-lg bg-muted px-4 py-3 text-center text-sm font-medium text-muted-foreground">
                  Vendu
                </div>
              ) : product.status === "RESERVED" ? (
                <ReservedNotice productId={product.id} />
              ) : (
                <BuyButton productId={product.id} />
              )}
              <Link href={`/chat/${product.seller.id}`} className="w-full">
                <Button size="lg" variant="outline" className="w-full text-primary">
                  <MessageCircle />
                  Chat avec le vendeur
                </Button>
              </Link>
            </div>
          </div>
        </aside>
      </div>

      <div className="fixed bottom-0 left-0 right-0 z-50 border-t border-border bg-background/95 p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] backdrop-blur md:hidden">
        <div className="mx-auto flex max-w-6xl gap-2.5">
          <div className="min-w-0 flex-1 [&>div]:w-full">
            {product.status === "SOLD" ? (
              <div className="rounded-lg bg-muted px-3 py-3 text-center text-sm font-medium text-muted-foreground">
                Vendu
              </div>
            ) : product.status === "RESERVED" ? (
              <ReservedNotice productId={product.id} />
            ) : (
              <BuyButton productId={product.id} />
            )}
          </div>
          <Link href={`/chat/${product.seller.id}`} className="min-w-0 flex-1">
            <Button size="lg" variant="outline" className="w-full text-primary">
              <MessageCircle />
              Chat
            </Button>
          </Link>
        </div>
      </div>

      {similarProducts.length > 0 && (
        <section className="mt-12 border-t border-border pt-8">
          <h2 className="mb-5 text-2xl font-bold tracking-tight">Produits similaires</h2>
          <Carousel opts={{ align: "start" }} className="w-full">
            <CarouselContent>
              {similarProducts.map((p: Product) => {
                const imageUrl = p.images?.[0]
                  ? `${process.env.NEXT_PUBLIC_API_URL?.replace(/\/api\/?$/, "")}/${p.images[0].url}`
                  : null;

                return (
                  <CarouselItem key={p.id} className="basis-[min(85%,360px)]">
                    <Link
                      href={`/products/${p.id}`}
                      className="group block h-full overflow-hidden rounded-2xl border border-border bg-card transition-all hover:-translate-y-1 hover:shadow-lg"
                    >
                      <div className="aspect-[4/3] overflow-hidden bg-muted">
                        {imageUrl ? (
                          <img
                            src={imageUrl}
                            alt={p.name}
                            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                          />
                        ) : (
                          <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
                            <ImageIcon className="mr-2 h-5 w-5" />
                            Aucune image
                          </div>
                        )}
                      </div>
                      <div className="flex min-h-44 flex-col p-4 sm:p-5">
                        <h3 className="line-clamp-1 font-semibold text-card-foreground">
                          {p.name}
                        </h3>
                        <p className="mt-1.5 line-clamp-2 text-sm text-muted-foreground">
                          {p.description}
                        </p>
                        <div className="mt-auto flex items-end justify-between gap-3 border-t border-border pt-4">
                          <div>
                            <p className="font-bold text-primary">
                              {formatPrice(p.price, p.currency)}
                            </p>
                            <p className="mt-0.5 text-xs text-muted-foreground">
                              {p.seller.name}
                            </p>
                          </div>
                          <span className="text-sm font-medium text-[#4AA3A2] group-hover:underline">
                            Voir le produit
                          </span>
                        </div>
                      </div>
                    </Link>
                  </CarouselItem>
                );
              })}
            </CarouselContent>
            <CarouselPrevious className="hidden md:flex -left-4" />
            <CarouselNext className="hidden md:flex -right-4" />
          </Carousel>
        </section>
      )}
    </main>
  );
}
