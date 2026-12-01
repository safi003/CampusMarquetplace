import { Request, Response } from "express";
import prisma from "../lib/prisma";
import { uploadFile, generateKey, removeFile } from "../lib/storage";
import { createProductSchema } from "../validators/product.validator";

function normalizeSearch(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function matchesSearch(
  product: {
    name: string;
    description: string;
    category: { name: string; slug: string } | null;
  },
  search: string
): boolean {
  const tokens = normalizeSearch(search).split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return true;

  const haystack = normalizeSearch(
    [
      product.name,
      product.description,
      product.category?.name ?? "",
      product.category?.slug ?? "",
    ].join(" ")
  );

  return tokens.every((token) => haystack.includes(token));
}

export async function createProduct(req: Request, res: Response) {
  try {
    const parsed = createProductSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ errors: parsed.error.flatten().fieldErrors });
    }
    const { name, description, price, currency, categoryId, address, handDelivery } = parsed.data;

    const files = req.files as Express.Multer.File[];
    if (!files || files.length === 0) {
      return res.status(400).json({ message: "Au moins une photo est requise" });
    }

    const seller = await prisma.user.findUnique({ where: { id: req.user!.id } });
    if (!seller?.imageCarteScolaire) {
      return res.status(403).json({ message: "Ajoutez votre pièce d'identité avant de publier une annonce" });
    }
    if (seller.cardStatus !== "APPROVED") {
      return res.status(403).json({
        message:
          seller.cardStatus === "REJECTED"
            ? "Votre pièce d'identité a été refusée. Veuillez la renvoyer pour revalidation."
            : "Votre pièce d'identité est en attente de vérification par un administrateur.",
      });
    }

    const product = await prisma.product.create({
      data: {
        name,
        description,
        price,
        currency,
        address,
        handDelivery,
        categoryId,
        sellerId: req.user!.id,
      },
    });

    for (const file of files) {
      const key = generateKey("uploads/products", file.originalname);
      const objectKey = await uploadFile(file.buffer, key, file.mimetype);
      await prisma.productImage.create({
        data: { url: objectKey, productId: product.id },
      });
    }

    const productWithImages = await prisma.product.findUnique({
      where: { id: product.id },
      include: { images: true },
    });

    return res.status(201).json(productWithImages);
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: "Erreur serveur" });
  }
}

export async function getProducts(req: Request, res: Response) {
  try {
    const { search, categoryId, sellerId, page = "1", limit = "20", random = "false" } = req.query;

    const take = Math.min(Math.max(Number(limit), 1), 100);
    const skip = (Math.max(Number(page), 1) - 1) * take;

    const products = await prisma.product.findMany({
      where: {
        status: "AVAILABLE",
        ...(categoryId && { categoryId: Number(categoryId) }),
        ...(sellerId && { sellerId: Number(sellerId) }),
      },
      include: {
        seller: { select: { id: true, name: true } },
        category: true,
        images: true,
      },
      orderBy: random === "true" ? { updatedAt: "asc" } : { createdAt: "desc" },
      take,
      skip,
    });

    // Recherche texte (garde ton filtre existant)
    const results = search
      ? products.filter((product) => matchesSearch(product, String(search)))
      : products;

    // Mélange léger si demandé
    const shuffled = random === "true"
      ? results.sort(() => Math.random() - 0.5)
      : results;

    return res.status(200).json(shuffled);
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: "Erreur serveur" });
  }
}

export async function getProductById(req: Request, res: Response) {
  try {
    const product = await prisma.product.findUnique({
      where: { id: Number(req.params.id) },
      include: {
        seller: { select: { id: true, name: true } },
        category: true,
        images: true,
      },
    });

    if (!product) {
      return res.status(404).json({ message: "Produit introuvable" });
    }

    return res.status(200).json(product);
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: "Erreur serveur" });
  }
}

export async function deleteProduct(req: Request, res: Response) {
  try {
    const id = Number(req.params.id);

    const product = await prisma.product.findUnique({
      where: { id },
      include: { images: true },
    });
    if (!product) {
      return res.status(404).json({ message: "Produit introuvable" });
    }

    if (product.sellerId !== req.user!.id) {
      return res.status(403).json({ message: "Vous n'êtes pas le propriétaire de ce produit" });
    }

    const deleted = await prisma.$transaction(async (tx) => {
      const order = await tx.order.findFirst({
        where: {
          productId: id,
          OR: [
            { status: { notIn: ["CANCELLED", "EXPIRED"] } },
            { paymentStatus: { in: ["HELD", "RELEASED"] } },
          ],
        },
        select: { id: true },
      });

      if (order) {
        return false;
      }

      await tx.order.deleteMany({
        where: {
          productId: id,
          status: { in: ["CANCELLED", "EXPIRED"] },
          paymentStatus: { in: ["NONE", "REFUNDED"] },
        },
      });
      await tx.wishlist.deleteMany({ where: { productId: id } });
      await tx.product.delete({ where: { id } });
      return true;
    });

    if (!deleted) {
      return res.status(409).json({
        message:
          "Impossible de supprimer un produit associé à une commande active ou à un paiement non clôturé.",
      });
    }

    for (const img of product.images) {
      await removeFile(img.url);
    }
    return res.status(200).json({ message: "Produit supprimé" });
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "P2003"
    ) {
      return res.status(409).json({
        message:
          "Impossible de supprimer ce produit car une commande ou un paiement y est encore lié.",
      });
    }
    console.error(error);
    return res.status(500).json({ message: "Erreur serveur" });
  }
}

export async function updateProduct(req: Request, res: Response) {
  try {
    const id = Number(req.params.id);

    const product = await prisma.product.findUnique({ where: { id } });
    if (!product) {
      return res.status(404).json({ message: "Produit introuvable" });
    }

    if (product.sellerId !== req.user!.id) {
      return res.status(403).json({ message: "Vous n'êtes pas le propriétaire de ce produit" });
    }

    const { name, description, price, currency, categoryId, address, handDelivery } = req.body;

    const updated = await prisma.product.update({
      where: { id },
      data: {
        ...(name !== undefined && { name }),
        ...(description !== undefined && { description }),
        ...(price !== undefined && { price: Number(price) }),
        ...(currency !== undefined && { currency }),
        ...(categoryId !== undefined && { categoryId: Number(categoryId) }),
        ...(address !== undefined && { address }),
        ...(handDelivery !== undefined && { handDelivery: handDelivery === true || handDelivery === "true" }),
      },
    });

    return res.status(200).json(updated);
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: "Erreur serveur" });
  }
}