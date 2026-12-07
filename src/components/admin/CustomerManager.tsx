"use client";

import React, { useMemo, useState } from "react";
import { AddressDetails, Booking, CustomerContact, UserProfile } from "@/types";
import {
  Building2,
  Calendar,
  Edit3,
  Eye,
  Mail,
  MapPin,
  Phone,
  Plus,
  Receipt,
  Search,
  Trash2,
  Truck,
  UserPlus,
  Users,
  X,
} from "lucide-react";

interface CustomerManagerProps {
  customers: UserProfile[];
  bookings: Booking[];
  onSaveCustomer: (profile: UserProfile) => Promise<void>;
  onDeleteCustomer: (uid: string) => Promise<void>;
  onSelectBooking: (booking: Booking) => void;
}

const emptyAddress = (): AddressDetails => ({
  street1: "",
  street2: "",
  city: "",
  county: "",
  postCode: "",
});

function formatAddress(addr?: AddressDetails): string {
  if (!addr || !addr.street1) return "Not specified";
  return [addr.street1, addr.street2, addr.city, addr.county, addr.postCode]
    .filter(Boolean)
    .join(", ");
}

export function CustomerManager({
  customers,
  bookings,
  onSaveCustomer,
  onDeleteCustomer,
  onSelectBooking,
}: CustomerManagerProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCustomerId, setSelectedCustomerId] = useState<string | null>(
    customers[0]?.uid || null
  );
  const [bookingFilter, setBookingFilter] = useState<"all" | "past" | "active">(
    "all"
  );

  // Add / Edit Customer Modal
  const [showCustomerModal, setShowCustomerModal] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<UserProfile | null>(
    null
  );
  const [formFirst, setFormFirst] = useState("");
  const [formLast, setFormLast] = useState("");
  const [formEmail, setFormEmail] = useState("");
  const [formPhone, setFormPhone] = useState("");
  const [formCompany, setFormCompany] = useState("");
  const [formInvoiceEmail, setFormInvoiceEmail] = useState("");
  const [formInvoicePhone, setFormInvoicePhone] = useState("");
  const [formInvoiceAddr, setFormInvoiceAddr] = useState<AddressDetails>(
    emptyAddress()
  );
  const [formDeliveryAddr, setFormDeliveryAddr] = useState<AddressDetails>(
    emptyAddress()
  );

  // Add / Edit Contact Modal
  const [showContactModal, setShowContactModal] = useState(false);
  const [editingContact, setEditingContact] = useState<CustomerContact | null>(
    null
  );
  const [contactName, setContactName] = useState("");
  const [contactRole, setContactRole] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [contactNotes, setContactNotes] = useState("");

  const filteredCustomers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter((c) => {
      const haystack = [
        c.firstName,
        c.lastName,
        c.companyName,
        c.email,
        c.invoiceEmail,
        c.phone,
        c.invoicePhone,
        c.invoiceAddress?.postCode,
        c.invoiceAddress?.city,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [customers, searchQuery]);

  const selectedCustomer = useMemo(() => {
    if (!filteredCustomers.length && !customers.length) return null;
    return (
      customers.find((c) => c.uid === selectedCustomerId) ||
      filteredCustomers[0] ||
      customers[0] ||
      null
    );
  }, [customers, filteredCustomers, selectedCustomerId]);

  const getCustomerBookings = (customer: UserProfile) => {
    return bookings
      .filter(
        (b) =>
          b.customerId === customer.uid ||
          b.customerEmail.toLowerCase() === customer.email.toLowerCase()
      )
      .sort((a, b) => b.dropOffDate.localeCompare(a.dropOffDate));
  };

  const selectedBookings = useMemo(() => {
    if (!selectedCustomer) return [];
    return bookings
      .filter(
        (b) =>
          b.customerId === selectedCustomer.uid ||
          b.customerEmail.toLowerCase() === selectedCustomer.email.toLowerCase()
      )
      .sort((a, b) => b.dropOffDate.localeCompare(a.dropOffDate));
  }, [selectedCustomer, bookings]);

  const pastBookings = useMemo(
    () =>
      selectedBookings.filter(
        (b) => b.status === "Completed" || b.status === "Cancelled"
      ),
    [selectedBookings]
  );

  const activeBookings = useMemo(
    () =>
      selectedBookings.filter(
        (b) => b.status !== "Completed" && b.status !== "Cancelled"
      ),
    [selectedBookings]
  );

  const visibleBookings = useMemo(() => {
    if (bookingFilter === "past") return pastBookings;
    if (bookingFilter === "active") return activeBookings;
    return selectedBookings;
  }, [bookingFilter, pastBookings, activeBookings, selectedBookings]);

  const totalSpend = useMemo(
    () =>
      selectedBookings
        .filter((b) => b.status !== "Cancelled")
        .reduce((sum, b) => sum + b.totalPrice, 0),
    [selectedBookings]
  );

  // Extract unique on-site delivery contacts from bookings that aren't already in customer.contacts
  const derivedBookingContacts = useMemo(() => {
    if (!selectedCustomer) return [];
    const savedEmails = new Set(
      (selectedCustomer.contacts || [])
        .map((c) => c.email?.toLowerCase())
        .filter(Boolean)
    );
    const savedPhones = new Set(
      (selectedCustomer.contacts || []).map((c) => c.phone).filter(Boolean)
    );
    const seen = new Set<string>();
    const list: {
      key: string;
      name: string;
      email?: string;
      phone: string;
      eventName?: string;
    }[] = [];

    selectedBookings.forEach((bk) => {
      const name =
        `${bk.deliveryContactFirstName} ${bk.deliveryContactLastName}`.trim();
      const email = bk.deliveryContactEmail?.trim();
      const phone = bk.deliveryContactPhone?.trim();
      if (!name && !phone && !email) return;
      const key = `${name.toLowerCase()}|${phone}|${email || ""}`;
      if (seen.has(key)) return;
      if (
        (email && savedEmails.has(email.toLowerCase())) ||
        (phone && savedPhones.has(phone))
      ) {
        return;
      }
      seen.add(key);
      list.push({ key, name, email, phone, eventName: bk.eventName });
    });

    return list;
  }, [selectedCustomer, selectedBookings]);

  const openAddCustomer = () => {
    setEditingCustomer(null);
    setFormFirst("");
    setFormLast("");
    setFormEmail("");
    setFormPhone("");
    setFormCompany("");
    setFormInvoiceEmail("");
    setFormInvoicePhone("");
    setFormInvoiceAddr(emptyAddress());
    setFormDeliveryAddr(emptyAddress());
    setShowCustomerModal(true);
  };

  const openEditCustomer = (customer: UserProfile) => {
    setEditingCustomer(customer);
    setFormFirst(customer.firstName);
    setFormLast(customer.lastName);
    setFormEmail(customer.email);
    setFormPhone(customer.phone);
    setFormCompany(customer.companyName || "");
    setFormInvoiceEmail(customer.invoiceEmail || "");
    setFormInvoicePhone(customer.invoicePhone || "");
    setFormInvoiceAddr(customer.invoiceAddress || emptyAddress());
    setFormDeliveryAddr(customer.defaultDeliveryAddress || emptyAddress());
    setShowCustomerModal(true);
  };

  const handleSaveCustomerModal = async (e: React.FormEvent) => {
    e.preventDefault();
    const now = new Date().toISOString();
    const profile: UserProfile = {
      ...(editingCustomer || {
        uid: `customer-${Date.now()}`,
        createdAt: now,
        contacts: [],
      }),
      email: formEmail.trim(),
      firstName: formFirst.trim(),
      lastName: formLast.trim(),
      phone: formPhone.trim(),
      role: "customer",
      isAdmin: false,
      isDriver: false,
      companyName: formCompany.trim() || undefined,
      invoiceEmail: formInvoiceEmail.trim() || undefined,
      invoicePhone: formInvoicePhone.trim() || undefined,
      invoiceAddress: formInvoiceAddr.street1.trim()
        ? {
            street1: formInvoiceAddr.street1.trim(),
            street2: formInvoiceAddr.street2?.trim() || undefined,
            city: formInvoiceAddr.city.trim(),
            county: formInvoiceAddr.county.trim(),
            postCode: formInvoiceAddr.postCode.trim(),
          }
        : undefined,
      defaultDeliveryAddress: formDeliveryAddr.street1.trim()
        ? {
            street1: formDeliveryAddr.street1.trim(),
            street2: formDeliveryAddr.street2?.trim() || undefined,
            city: formDeliveryAddr.city.trim(),
            county: formDeliveryAddr.county.trim(),
            postCode: formDeliveryAddr.postCode.trim(),
          }
        : undefined,
      updatedAt: now,
    };

    await onSaveCustomer(profile);
    setSelectedCustomerId(profile.uid);
    setShowCustomerModal(false);
  };

  const openAddContact = () => {
    setEditingContact(null);
    setContactName("");
    setContactRole("");
    setContactEmail("");
    setContactPhone("");
    setContactNotes("");
    setShowContactModal(true);
  };

  const openEditContact = (contact: CustomerContact) => {
    setEditingContact(contact);
    setContactName(contact.name);
    setContactRole(contact.role || "");
    setContactEmail(contact.email || "");
    setContactPhone(contact.phone || "");
    setContactNotes(contact.notes || "");
    setShowContactModal(true);
  };

  const handleSaveContactModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCustomer) return;
    const existingContacts = selectedCustomer.contacts || [];
    const nextContact: CustomerContact = {
      id: editingContact?.id || `contact-${Date.now()}`,
      name: contactName.trim(),
      role: contactRole.trim() || undefined,
      email: contactEmail.trim() || undefined,
      phone: contactPhone.trim() || undefined,
      notes: contactNotes.trim() || undefined,
    };

    const nextContacts = editingContact
      ? existingContacts.map((c) => (c.id === editingContact.id ? nextContact : c))
      : [...existingContacts, nextContact];

    await onSaveCustomer({
      ...selectedCustomer,
      contacts: nextContacts,
    });
    setShowContactModal(false);
  };

  const handleDeleteContact = async (contactId: string) => {
    if (!selectedCustomer) return;
    const nextContacts = (selectedCustomer.contacts || []).filter(
      (c) => c.id !== contactId
    );
    await onSaveCustomer({
      ...selectedCustomer,
      contacts: nextContacts,
    });
  };

  const handlePromoteBookingContact = async (c: {
    name: string;
    email?: string;
    phone: string;
    eventName?: string;
  }) => {
    if (!selectedCustomer) return;
    const existingContacts = selectedCustomer.contacts || [];
    const nextContact: CustomerContact = {
      id: `contact-${crypto.randomUUID()}`,
      name: c.name,
      role: "On-Site Delivery Contact",
      email: c.email,
      phone: c.phone,
      notes: c.eventName ? `From event: ${c.eventName}` : undefined,
    };
    await onSaveCustomer({
      ...selectedCustomer,
      contacts: [...existingContacts, nextContact],
    });
  };

  return (
    <div className="space-y-4">
      {/* Top Toolbar */}
      <div className="bg-white rounded-lg border border-slate-200 p-3 flex flex-wrap items-center justify-between gap-3 shadow-2xs">
        <div className="relative flex-1 min-w-[240px] max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search customers by company, name, email, phone, or postcode..."
            className="w-full pl-9 pr-3 py-1.5 rounded-md border border-slate-300 text-xs text-slate-900"
          />
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs text-slate-500 font-medium">
            {filteredCustomers.length} customer
            {filteredCustomers.length === 1 ? "" : "s"}
          </span>
          <button
            type="button"
            onClick={openAddCustomer}
            className="px-3 py-1.5 rounded-md bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold inline-flex items-center gap-1.5 transition"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Customer
          </button>
        </div>
      </div>

      {/* Master-Detail Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Left: Customer List */}
        <div className="lg:col-span-4 bg-white rounded-lg border border-slate-200 shadow-2xs overflow-hidden">
          <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-600">
            Customer Accounts ({filteredCustomers.length})
          </div>
          {filteredCustomers.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">
              No customers match your search.
            </div>
          ) : (
            <div className="divide-y divide-slate-100 max-h-[760px] overflow-y-auto">
              {filteredCustomers.map((cust) => {
                const custBookings = getCustomerBookings(cust);
                const isSelected = selectedCustomer?.uid === cust.uid;
                const spend = custBookings
                  .filter((b) => b.status !== "Cancelled")
                  .reduce((s, b) => s + b.totalPrice, 0);

                return (
                  <button
                    key={cust.uid}
                    type="button"
                    onClick={() => setSelectedCustomerId(cust.uid)}
                    className={`w-full text-left p-3.5 transition hover:bg-slate-50 ${
                      isSelected
                        ? "bg-sky-50/70 border-l-4 border-l-[#12458D]"
                        : "border-l-4 border-l-transparent"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-slate-900 truncate">
                          {cust.companyName ||
                            `${cust.firstName} ${cust.lastName}`}
                        </p>
                        {cust.companyName && (
                          <p className="text-[11px] text-slate-600 truncate">
                            {cust.firstName} {cust.lastName}
                          </p>
                        )}
                      </div>
                      <span className="shrink-0 px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[10px] font-bold">
                        {custBookings.length} booking
                        {custBookings.length === 1 ? "" : "s"}
                      </span>
                    </div>
                    <div className="mt-2 space-y-0.5 text-[11px] text-slate-500">
                      <p className="truncate flex items-center gap-1.5">
                        <Mail className="w-3 h-3 text-slate-400 shrink-0" />
                        {cust.email}
                      </p>
                      <p className="truncate flex items-center gap-1.5">
                        <Phone className="w-3 h-3 text-slate-400 shrink-0" />
                        {cust.phone || "No phone"}
                      </p>
                    </div>
                    <div className="mt-2 flex items-center justify-between text-[10px] text-slate-500 pt-1.5 border-t border-slate-100">
                      <span>
                        {cust.invoiceAddress?.city
                          ? `${cust.invoiceAddress.city} (${cust.invoiceAddress.postCode})`
                          : "No billing postcode"}
                      </span>
                      <span className="font-bold text-slate-700">
                        £{spend.toFixed(2)}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Right: Customer Dossier */}
        <div className="lg:col-span-8 space-y-4">
          {!selectedCustomer ? (
            <div className="bg-white rounded-lg border border-slate-200 p-12 text-center text-sm text-slate-500">
              Select a customer from the directory or add a new customer.
            </div>
          ) : (
            <>
              {/* Customer Header Card */}
              <div className="bg-white rounded-lg border border-slate-200 p-5 shadow-2xs">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <Building2 className="w-5 h-5 text-[#12458D]" />
                      <h2 className="text-lg font-bold text-slate-900">
                        {selectedCustomer.companyName ||
                          `${selectedCustomer.firstName} ${selectedCustomer.lastName}`}
                      </h2>
                    </div>
                    <p className="text-xs text-slate-600 mt-0.5">
                      Primary Contact:{" "}
                      <span className="font-semibold text-slate-900">
                        {selectedCustomer.firstName} {selectedCustomer.lastName}
                      </span>{" "}
                      • Account ID:{" "}
                      <span className="font-mono text-slate-500">
                        {selectedCustomer.uid}
                      </span>
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openEditCustomer(selectedCustomer)}
                      className="px-3 py-1.5 rounded-md border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold inline-flex items-center gap-1.5"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      Edit Details
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (
                          window.confirm(
                            `Remove customer "${
                              selectedCustomer.companyName ||
                              selectedCustomer.email
                            }"?`
                          )
                        ) {
                          onDeleteCustomer(selectedCustomer.uid);
                        }
                      }}
                      className="px-2.5 py-1.5 rounded-md border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 text-xs font-semibold inline-flex items-center gap-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Remove
                    </button>
                  </div>
                </div>

                {/* Mini Stats */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-4 pt-4 border-t border-slate-100">
                  <div className="p-2.5 rounded-md bg-slate-50 border border-slate-200">
                    <p className="text-[10px] font-bold uppercase text-slate-500">
                      Total Bookings
                    </p>
                    <p className="text-base font-extrabold text-slate-900 mt-0.5">
                      {selectedBookings.length}
                    </p>
                  </div>
                  <div className="p-2.5 rounded-md bg-slate-50 border border-slate-200">
                    <p className="text-[10px] font-bold uppercase text-slate-500">
                      Past / Completed
                    </p>
                    <p className="text-base font-extrabold text-emerald-700 mt-0.5">
                      {pastBookings.length}
                    </p>
                  </div>
                  <div className="p-2.5 rounded-md bg-slate-50 border border-slate-200">
                    <p className="text-[10px] font-bold uppercase text-slate-500">
                      Active / Upcoming
                    </p>
                    <p className="text-base font-extrabold text-[#12458D] mt-0.5">
                      {activeBookings.length}
                    </p>
                  </div>
                  <div className="p-2.5 rounded-md bg-slate-50 border border-slate-200">
                    <p className="text-[10px] font-bold uppercase text-slate-500">
                      Lifetime Spend
                    </p>
                    <p className="text-base font-extrabold text-slate-900 mt-0.5">
                      £{totalSpend.toFixed(2)}
                    </p>
                  </div>
                </div>
              </div>

              {/* Email, Phone & Billing Details */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="bg-white rounded-lg border border-slate-200 p-4 shadow-2xs space-y-3">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                    <Phone className="w-3.5 h-3.5 text-[#12458D]" />
                    Email &amp; Phone Details
                  </h3>
                  <div className="space-y-2.5 text-xs">
                    <div>
                      <p className="text-[10px] font-bold uppercase text-slate-400">
                        Primary Email
                      </p>
                      <p className="font-semibold text-slate-900">
                        {selectedCustomer.email || "—"}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] font-bold uppercase text-slate-400">
                        Billing / Accounts Email
                      </p>
                      <p className="font-semibold text-slate-900">
                        {selectedCustomer.invoiceEmail ||
                          selectedCustomer.email ||
                          "—"}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] font-bold uppercase text-slate-400">
                        Primary Phone
                      </p>
                      <p className="font-semibold text-slate-900">
                        {selectedCustomer.phone || "—"}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] font-bold uppercase text-slate-400">
                        Billing / Accounts Phone
                      </p>
                      <p className="font-semibold text-slate-900">
                        {selectedCustomer.invoicePhone ||
                          selectedCustomer.phone ||
                          "—"}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="bg-white rounded-lg border border-slate-200 p-4 shadow-2xs space-y-3">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                    <Receipt className="w-3.5 h-3.5 text-[#12458D]" />
                    Billing &amp; Default Delivery Address
                  </h3>
                  <div className="space-y-2.5 text-xs">
                    <div>
                      <p className="text-[10px] font-bold uppercase text-slate-400">
                        Company / Legal Name
                      </p>
                      <p className="font-semibold text-slate-900">
                        {selectedCustomer.companyName || "Private Individual"}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] font-bold uppercase text-slate-400">
                        Invoice / Billing Address
                      </p>
                      <p className="text-slate-700 leading-relaxed">
                        {formatAddress(selectedCustomer.invoiceAddress)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] font-bold uppercase text-slate-400">
                        Default Delivery Address
                      </p>
                      <p className="text-slate-700 leading-relaxed">
                        {formatAddress(selectedCustomer.defaultDeliveryAddress)}
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Contacts for this Customer */}
              <div className="bg-white rounded-lg border border-slate-200 shadow-2xs overflow-hidden">
                <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5 text-[#12458D]" />
                    Contacts for this Customer (
                    {(selectedCustomer.contacts || []).length})
                  </h3>
                  <button
                    type="button"
                    onClick={openAddContact}
                    className="px-2.5 py-1 rounded bg-slate-900 text-white text-[11px] font-bold inline-flex items-center gap-1 hover:bg-slate-800"
                  >
                    <UserPlus className="w-3 h-3" />
                    Add Contact
                  </button>
                </div>

                <div className="p-4 space-y-3">
                  {(selectedCustomer.contacts || []).length === 0 ? (
                    <p className="text-xs text-slate-500">
                      No additional contacts saved yet. Click &ldquo;Add
                      Contact&rdquo; to store accounts, event, or on-site
                      contacts.
                    </p>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {(selectedCustomer.contacts || []).map((contact) => (
                        <div
                          key={contact.id}
                          className="p-3 rounded-lg border border-slate-200 bg-slate-50/70 flex items-start justify-between gap-2 text-xs"
                        >
                          <div className="space-y-1 min-w-0">
                            <p className="font-bold text-slate-900">
                              {contact.name}
                            </p>
                            {contact.role && (
                              <p className="text-[11px] font-semibold text-[#12458D]">
                                {contact.role}
                              </p>
                            )}
                            {contact.email && (
                              <p className="text-[11px] text-slate-600 flex items-center gap-1 truncate">
                                <Mail className="w-3 h-3 text-slate-400 shrink-0" />
                                {contact.email}
                              </p>
                            )}
                            {contact.phone && (
                              <p className="text-[11px] text-slate-600 flex items-center gap-1">
                                <Phone className="w-3 h-3 text-slate-400 shrink-0" />
                                {contact.phone}
                              </p>
                            )}
                            {contact.notes && (
                              <p className="text-[11px] text-slate-500 italic">
                                {contact.notes}
                              </p>
                            )}
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => openEditContact(contact)}
                              className="p-1 text-slate-400 hover:text-slate-700"
                              title="Edit Contact"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteContact(contact.id)}
                              className="p-1 text-slate-400 hover:text-red-600"
                              title="Remove Contact"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {derivedBookingContacts.length > 0 && (
                    <div className="pt-3 border-t border-slate-100">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-2">
                        On-Site Contacts Found in Bookings
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {derivedBookingContacts.map((dc) => (
                          <div
                            key={dc.key}
                            className="px-3 py-1.5 rounded-md border border-slate-200 bg-white text-[11px] flex items-center gap-2"
                          >
                            <span className="font-semibold text-slate-800">
                              {dc.name}
                            </span>
                            <span className="text-slate-500">
                              {dc.phone || dc.email}
                            </span>
                            <button
                              type="button"
                              onClick={() => handlePromoteBookingContact(dc)}
                              className="text-[#12458D] font-bold hover:underline"
                            >
                              + Save
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Past Delivery Details */}
              <div className="bg-white rounded-lg border border-slate-200 shadow-2xs overflow-hidden">
                <div className="px-4 py-3 bg-slate-50 border-b border-slate-200">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-[#12458D]" />
                    Past Delivery Details &amp; Site History (
                    {selectedBookings.length})
                  </h3>
                </div>
                {selectedBookings.length === 0 ? (
                  <div className="p-6 text-center text-xs text-slate-500">
                    No past delivery records for this customer yet.
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {selectedBookings.map((bk) => (
                      <div
                        key={`del-${bk.id}`}
                        className="p-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3 text-xs hover:bg-slate-50/70"
                      >
                        <div className="space-y-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-mono font-bold text-[#12458D]">
                              {bk.bookingReference}
                            </span>
                            <span className="font-bold text-slate-900">
                              {bk.eventName || "Standard Hire"}
                            </span>
                            <span className="text-[11px] text-slate-500">
                              ({bk.dropOffDate} → {bk.pickUpDate})
                            </span>
                          </div>
                          <p className="text-slate-700 font-medium">
                            {formatAddress(bk.deliveryAddress)}
                          </p>
                          <p className="text-[11px] text-slate-500">
                            On-site contact:{" "}
                            <span className="font-semibold text-slate-700">
                              {bk.deliveryContactFirstName}{" "}
                              {bk.deliveryContactLastName}
                            </span>{" "}
                            • {bk.deliveryContactPhone}
                            {bk.deliveryContactEmail
                              ? ` • ${bk.deliveryContactEmail}`
                              : ""}
                          </p>
                          <div className="flex flex-wrap gap-1.5 pt-1">
                            <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-[10px] font-semibold">
                              Access: {bk.locationAccess}
                            </span>
                            <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-[10px] font-semibold">
                              Surface: {bk.surfaceType} ({bk.surfaceLevel})
                            </span>
                            <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-[10px] font-semibold">
                              Assistance: {bk.assistanceAvailable}
                            </span>
                          </div>
                          {bk.additionalComments && (
                            <p className="text-[11px] text-slate-500 italic pt-0.5">
                              &ldquo;{bk.additionalComments}&rdquo;
                            </p>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => onSelectBooking(bk)}
                          className="shrink-0 px-2.5 py-1.5 rounded border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-[11px] font-semibold inline-flex items-center gap-1"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          View POD / Details
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Past Bookings */}
              <div className="bg-white rounded-lg border border-slate-200 shadow-2xs overflow-hidden">
                <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-[#12458D]" />
                    Bookings History ({visibleBookings.length})
                  </h3>
                  <div className="flex items-center gap-1">
                    {(
                      [
                        { id: "all", label: `All (${selectedBookings.length})` },
                        {
                          id: "past",
                          label: `Past / Completed (${pastBookings.length})`,
                        },
                        {
                          id: "active",
                          label: `Active (${activeBookings.length})`,
                        },
                      ] as const
                    ).map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setBookingFilter(f.id)}
                        className={`px-2.5 py-1 rounded text-[11px] font-semibold transition ${
                          bookingFilter === f.id
                            ? "bg-slate-900 text-white"
                            : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-100"
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                </div>

                {visibleBookings.length === 0 ? (
                  <div className="p-6 text-center text-xs text-slate-500">
                    No bookings in this view.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-slate-100 text-slate-600 border-b border-slate-200 uppercase text-[10px] tracking-wider">
                          <th className="py-2 px-4 font-bold">Ref</th>
                          <th className="py-2 px-4 font-bold">Event &amp; Dates</th>
                          <th className="py-2 px-4 font-bold">Trailers</th>
                          <th className="py-2 px-4 font-bold">Status</th>
                          <th className="py-2 px-4 font-bold">Total</th>
                          <th className="py-2 px-4 font-bold text-right">
                            Inspect
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200">
                        {visibleBookings.map((bk) => (
                          <tr key={bk.id} className="hover:bg-slate-50">
                            <td className="py-2.5 px-4 font-mono font-bold text-[#12458D]">
                              {bk.bookingReference}
                            </td>
                            <td className="py-2.5 px-4">
                              <p className="font-semibold text-slate-900">
                                {bk.eventName || "Trailer Hire"}
                              </p>
                              <p className="text-[11px] text-slate-500">
                                {bk.dropOffDate} → {bk.pickUpDate} ({bk.hireDays}
                                d)
                              </p>
                            </td>
                            <td className="py-2.5 px-4">
                              {bk.trailers.map((t) => (
                                <div key={t.itemId} className="text-[11px]">
                                  <span className="font-bold text-slate-800">
                                    {t.allocatedUnitCode || "TBA"}
                                  </span>{" "}
                                  <span className="text-slate-500">
                                    — {t.categoryName}
                                  </span>
                                </div>
                              ))}
                            </td>
                            <td className="py-2.5 px-4">
                              <span
                                className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                  bk.status === "Completed"
                                    ? "bg-emerald-100 text-emerald-800"
                                    : bk.status === "Cancelled"
                                    ? "bg-red-100 text-red-700"
                                    : "bg-sky-100 text-[#12458D]"
                                }`}
                              >
                                {bk.status}
                              </span>
                            </td>
                            <td className="py-2.5 px-4 font-bold text-slate-900">
                              £{bk.totalPrice.toFixed(2)}
                            </td>
                            <td className="py-2.5 px-4 text-right">
                              <button
                                type="button"
                                onClick={() => onSelectBooking(bk)}
                                className="px-2.5 py-1 rounded border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 font-semibold inline-flex items-center gap-1"
                              >
                                <Truck className="w-3 h-3" />
                                Open
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Modal: Add / Edit Customer */}
      {showCustomerModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 overflow-y-auto">
          <form
            onSubmit={handleSaveCustomerModal}
            className="bg-white rounded-xl max-w-2xl w-full p-6 space-y-4 shadow-xl border border-slate-200 my-8"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
                {editingCustomer ? "Edit Customer Account" : "Add New Customer"}
              </h3>
              <button
                type="button"
                onClick={() => setShowCustomerModal(false)}
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  First Name *
                </label>
                <input
                  type="text"
                  required
                  value={formFirst}
                  onChange={(e) => setFormFirst(e.target.value)}
                  className="w-full rounded border border-slate-300 px-3 py-1.5 text-xs text-slate-900"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Last Name *
                </label>
                <input
                  type="text"
                  required
                  value={formLast}
                  onChange={(e) => setFormLast(e.target.value)}
                  className="w-full rounded border border-slate-300 px-3 py-1.5 text-xs text-slate-900"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Primary Email *
                </label>
                <input
                  type="email"
                  required
                  value={formEmail}
                  onChange={(e) => setFormEmail(e.target.value)}
                  className="w-full rounded border border-slate-300 px-3 py-1.5 text-xs text-slate-900"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Primary Phone *
                </label>
                <input
                  type="tel"
                  required
                  value={formPhone}
                  onChange={(e) => setFormPhone(e.target.value)}
                  className="w-full rounded border border-slate-300 px-3 py-1.5 text-xs text-slate-900"
                />
              </div>
            </div>

            <div className="pt-2 border-t border-slate-100 space-y-3">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Billing &amp; Accounts Details
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Company Name
                  </label>
                  <input
                    type="text"
                    value={formCompany}
                    onChange={(e) => setFormCompany(e.target.value)}
                    className="w-full rounded border border-slate-300 px-3 py-1.5 text-xs text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Billing / Accounts Email
                  </label>
                  <input
                    type="email"
                    value={formInvoiceEmail}
                    onChange={(e) => setFormInvoiceEmail(e.target.value)}
                    placeholder="accounts@company.co.uk"
                    className="w-full rounded border border-slate-300 px-3 py-1.5 text-xs text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Billing / Accounts Phone
                  </label>
                  <input
                    type="tel"
                    value={formInvoicePhone}
                    onChange={(e) => setFormInvoicePhone(e.target.value)}
                    className="w-full rounded border border-slate-300 px-3 py-1.5 text-xs text-slate-900"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  type="text"
                  value={formInvoiceAddr.street1}
                  onChange={(e) =>
                    setFormInvoiceAddr({
                      ...formInvoiceAddr,
                      street1: e.target.value,
                    })
                  }
                  placeholder="Billing Street Address 1"
                  className="rounded border border-slate-300 px-3 py-1.5 text-xs text-slate-900"
                />
                <input
                  type="text"
                  value={formInvoiceAddr.street2 || ""}
                  onChange={(e) =>
                    setFormInvoiceAddr({
                      ...formInvoiceAddr,
                      street2: e.target.value,
                    })
                  }
                  placeholder="Billing Street Address 2 (optional)"
                  className="rounded border border-slate-300 px-3 py-1.5 text-xs text-slate-900"
                />
              </div>
              <div className="grid grid-cols-3 gap-2">
                <input
                  type="text"
                  value={formInvoiceAddr.city}
                  onChange={(e) =>
                    setFormInvoiceAddr({
                      ...formInvoiceAddr,
                      city: e.target.value,
                    })
                  }
                  placeholder="City"
                  className="rounded border border-slate-300 px-3 py-1.5 text-xs text-slate-900"
                />
                <input
                  type="text"
                  value={formInvoiceAddr.county}
                  onChange={(e) =>
                    setFormInvoiceAddr({
                      ...formInvoiceAddr,
                      county: e.target.value,
                    })
                  }
                  placeholder="County"
                  className="rounded border border-slate-300 px-3 py-1.5 text-xs text-slate-900"
                />
                <input
                  type="text"
                  value={formInvoiceAddr.postCode}
                  onChange={(e) =>
                    setFormInvoiceAddr({
                      ...formInvoiceAddr,
                      postCode: e.target.value,
                    })
                  }
                  placeholder="Postcode"
                  className="rounded border border-slate-300 px-3 py-1.5 text-xs text-slate-900"
                />
              </div>
            </div>

            <div className="pt-2 border-t border-slate-100 space-y-2">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Default Delivery Address (Optional)
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  type="text"
                  value={formDeliveryAddr.street1}
                  onChange={(e) =>
                    setFormDeliveryAddr({
                      ...formDeliveryAddr,
                      street1: e.target.value,
                    })
                  }
                  placeholder="Delivery Street / Site Name"
                  className="rounded border border-slate-300 px-3 py-1.5 text-xs text-slate-900"
                />
                <input
                  type="text"
                  value={formDeliveryAddr.street2 || ""}
                  onChange={(e) =>
                    setFormDeliveryAddr({
                      ...formDeliveryAddr,
                      street2: e.target.value,
                    })
                  }
                  placeholder="Gate / Access Note (optional)"
                  className="rounded border border-slate-300 px-3 py-1.5 text-xs text-slate-900"
                />
              </div>
              <div className="grid grid-cols-3 gap-2">
                <input
                  type="text"
                  value={formDeliveryAddr.city}
                  onChange={(e) =>
                    setFormDeliveryAddr({
                      ...formDeliveryAddr,
                      city: e.target.value,
                    })
                  }
                  placeholder="City"
                  className="rounded border border-slate-300 px-3 py-1.5 text-xs text-slate-900"
                />
                <input
                  type="text"
                  value={formDeliveryAddr.county}
                  onChange={(e) =>
                    setFormDeliveryAddr({
                      ...formDeliveryAddr,
                      county: e.target.value,
                    })
                  }
                  placeholder="County"
                  className="rounded border border-slate-300 px-3 py-1.5 text-xs text-slate-900"
                />
                <input
                  type="text"
                  value={formDeliveryAddr.postCode}
                  onChange={(e) =>
                    setFormDeliveryAddr({
                      ...formDeliveryAddr,
                      postCode: e.target.value,
                    })
                  }
                  placeholder="Postcode"
                  className="rounded border border-slate-300 px-3 py-1.5 text-xs text-slate-900"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowCustomerModal(false)}
                className="px-3 py-1.5 rounded border border-slate-300 text-xs font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 rounded bg-slate-900 text-white text-xs font-bold"
              >
                {editingCustomer ? "Save Changes" : "Create Customer"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal: Add / Edit Customer Contact */}
      {showContactModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4">
          <form
            onSubmit={handleSaveContactModal}
            className="bg-white rounded-xl max-w-md w-full p-5 space-y-3 shadow-xl border border-slate-200"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
                {editingContact ? "Edit Contact" : "Add Customer Contact"}
              </h3>
              <button
                type="button"
                onClick={() => setShowContactModal(false)}
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Contact Name *
              </label>
              <input
                type="text"
                required
                value={contactName}
                onChange={(e) => setContactName(e.target.value)}
                className="w-full rounded border border-slate-300 px-3 py-1.5 text-xs text-slate-900"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Role / Department
              </label>
              <input
                type="text"
                value={contactRole}
                onChange={(e) => setContactRole(e.target.value)}
                placeholder="e.g. Accounts Payable, Event Manager"
                className="w-full rounded border border-slate-300 px-3 py-1.5 text-xs text-slate-900"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Email
                </label>
                <input
                  type="email"
                  value={contactEmail}
                  onChange={(e) => setContactEmail(e.target.value)}
                  className="w-full rounded border border-slate-300 px-3 py-1.5 text-xs text-slate-900"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Phone
                </label>
                <input
                  type="tel"
                  value={contactPhone}
                  onChange={(e) => setContactPhone(e.target.value)}
                  className="w-full rounded border border-slate-300 px-3 py-1.5 text-xs text-slate-900"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Notes
              </label>
              <input
                type="text"
                value={contactNotes}
                onChange={(e) => setContactNotes(e.target.value)}
                placeholder="Optional notes..."
                className="w-full rounded border border-slate-300 px-3 py-1.5 text-xs text-slate-900"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowContactModal(false)}
                className="px-3 py-1.5 rounded border border-slate-300 text-xs font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 rounded bg-slate-900 text-white text-xs font-bold"
              >
                Save Contact
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
