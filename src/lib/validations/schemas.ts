import { z } from "zod";

export const loginSchema = z.object({
  email: z.string().email("Please enter a valid email address"),
  password: z.string().min(6, "Password must be at least 6 characters"),
});

export const registerSchema = z.object({
  displayName: z.string().min(2, "Name must be at least 2 characters"),
  email: z.string().email("Please enter a valid email address"),
  phone: z.string().min(8, "Enter a valid phone number").max(20),
  password: z.string().min(6, "Password must be at least 6 characters"),
  confirmPassword: z.string().min(6, "Confirm your password"),
}).refine((data) => data.password === data.confirmPassword, {
  message: "Passwords do not match",
  path: ["confirmPassword"],
});

export const productSchema = z.object({
  name: z.string().min(1, "Product name is required"),
  sku: z.string().optional().default(""),
  barcode: z.string().optional().default(""),
  categoryId: z.string().optional().default("general"),
  categoryName: z.string().optional().default("General"),
  purchasePrice: z.coerce.number().min(0, "Must be >= 0").default(0),
  sellingPrice: z.coerce.number().min(0, "Selling price must be >= 0"),
  mrp: z.coerce.number().min(0, "MRP must be >= 0").default(0),
  taxRate: z.coerce.number().min(0).max(100).default(0),
  stock: z.coerce.number().min(0).default(0),
  minStock: z.coerce.number().min(0).default(5),
  unit: z.string().min(1).default("pcs"),
  brand: z.string().optional().default(""),
  size: z.string().optional().default(""),
  color: z.string().optional().default(""),
  weight: z.string().optional().default(""),
  batchNumber: z.string().optional().default(""),
  expiryDate: z.string().optional().default(""),
  manufacturer: z.string().optional().default(""),
  imageUrl: z.string().optional().default(""),
});

export const customerSchema = z.object({
  name: z.string().min(1, "Customer name is required"),
  phone: z.string().min(6, "Valid phone number is required"),
  email: z.string().email("Invalid email").optional().or(z.literal("")),
  address: z.string().optional().default(""),
  gstNumber: z.string().optional().default(""),
  outstandingBalance: z.coerce.number().default(0),
});

export const supplierSchema = z.object({
  name: z.string().min(1, "Supplier name is required"),
  phone: z.string().min(6, "Valid phone number is required"),
  email: z.string().email("Invalid email").optional().or(z.literal("")),
  address: z.string().optional().default(""),
  gstNumber: z.string().optional().default(""),
  outstandingPayable: z.coerce.number().default(0),
});

export const expenseSchema = z.object({
  title: z.string().min(1, "Expense title is required"),
  category: z.string().min(1, "Category is required"),
  amount: z.coerce.number().positive("Amount must be greater than 0"),
  paymentMethod: z.enum(["cash", "upi", "card", "bank_transfer"]),
  date: z.string().min(1, "Date is required"),
  notes: z.string().optional().default(""),
});

export type LoginFormValues = z.infer<typeof loginSchema>;
export type RegisterFormValues = z.infer<typeof registerSchema>;
export type ProductFormValues = z.infer<typeof productSchema>;
export type CustomerFormValues = z.infer<typeof customerSchema>;
export type SupplierFormValues = z.infer<typeof supplierSchema>;
export type ExpenseFormValues = z.infer<typeof expenseSchema>;
