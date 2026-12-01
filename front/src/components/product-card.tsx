"use client";

import { motion } from "motion/react";
import { ArrowRight, CalendarDays, Image as ImageIcon } from "lucide-react";
import { Product } from "@/types/product";
import { cn } from "@/lib/utils";
import { formatPrice, formatDate } from "@/lib/format-price";

export function ProductCard({ product, className }: { product: Product; className?: string }) {
  const imageUrl = product.images?.[0]
    ? `${process.env.NEXT_PUBLIC_API_URL?.replace(/\/api\/?$/, "")}/${product.images[0].url}`
    : null;

  return (
    <motion.a
      href={`/products/${product.id}`}
      className={cn("group flex h-[420px] w-[280px] flex-shrink-0 snap-start flex-col overflow-hidden rounded-2xl border border-border bg-card transition-shadow hover:shadow-lg sm:w-[300px]", className)}
      whileHover={{ y: -8 }}
      transition={{ type: "spring", stiffness: 300, damping: 20 }}
    >
      <div className="relative aspect-[4/3] shrink-0 overflow-hidden bg-muted">
        {imageUrl ? (
          <img
            src={imageUrl}
            alt={product.name}
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full flex-col items-center justify-center gap-2 text-sm text-muted-foreground">
            <ImageIcon className="h-8 w-8" />
            Aucune image
          </div>
        )}
      </div>
      <div className="flex min-h-0 flex-1 flex-col p-4">
        <div>
          <h3 className="line-clamp-1 text-lg font-bold leading-snug text-card-foreground">
            {product.name}
          </h3>
          <p className="mt-1.5 line-clamp-2 text-sm leading-5 text-muted-foreground">
            {product.description}
          </p>
        </div>
        <div className="mt-auto flex shrink-0 items-end justify-between gap-3 border-t border-border pt-3">
          <div className="min-w-0">
            <p className="truncate text-lg font-bold text-primary">
              {formatPrice(product.price, product.currency)}
            </p>
            <p className="mt-0.5 truncate text-sm font-medium text-card-foreground">
              {product.seller.name}
            </p>
            <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
              <CalendarDays className="h-3 w-3 shrink-0" />
              {formatDate(product.createdAt)}
            </p>
          </div>
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-secondary text-secondary-foreground transition-all duration-300 group-hover:rotate-[-45deg] group-hover:bg-primary group-hover:text-primary-foreground">
            <ArrowRight className="h-4 w-4" />
          </div>
        </div>
      </div>
    </motion.a>
  );
}
