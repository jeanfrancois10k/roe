'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import {
  Sliders,
  Building2,
  Phone,
  MapPin,
  FileText,
  Printer,
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  Save,
  QrCode,
  Sparkles,
  Image as ImageIcon,
  Upload,
  Trash2,
  Sun,
  Moon,
  KeyRound,
  Lock,
} from 'lucide-react';
import { Sidebar } from '../../components/Sidebar';
import { Header } from '../../components/Header';
import { api } from '../../lib/api';

type PayoutKey =
  | 'firstLotPayout'
  | 'secondLotPayout'
  | 'thirdLotPayout'
  | 'mariagePayout'
  | 'mariageGratuitPayout'
  | 'loto3Payout'
  | 'loto4Payout'
  | 'loto5Payout';

const PAYOUT_FIELDS: Array<{
  key: PayoutKey;
  label: string;
  hint: string;
  placeholder: string;
}> = [
  { key: 'firstLotPayout', label: '1er Lot Bòlèt', hint: 'Numéro gagnant au 1er lot', placeholder: 'ex: 500' },
  { key: 'secondLotPayout', label: '2e Lot Bòlèt', hint: 'Numéro gagnant au 2e lot', placeholder: 'ex: 200' },
  { key: 'thirdLotPayout', label: '3e Lot Bòlèt', hint: 'Numéro gagnant au 3e lot', placeholder: 'ex: 100' },
  { key: 'mariagePayout', label: 'Mariage payant', hint: 'Combinaison Mariage gagnante', placeholder: 'ex: 1000' },
  { key: 'mariageGratuitPayout', label: 'Mariage Gratis', hint: 'Gain versé au gagnant gratuit', placeholder: 'ex: 1500' },
  { key: 'loto3Payout', label: 'Loto 3', hint: 'Numéro à 3 chiffres gagnant', placeholder: 'ex: 500' },
  { key: 'loto4Payout', label: 'Loto 4', hint: 'Combinaison Loto 4 gagnante', placeholder: 'ex: 5000' },
  { key: 'loto5Payout', label: 'Loto 5', hint: 'Combinaison Loto 5 gagnante', placeholder: 'ex: 25000' },
];

const EMPTY_PAYOUT_INPUTS: Record<PayoutKey, string> = {
  firstLotPayout: '',
  secondLotPayout: '',
  thirdLotPayout: '',
  mariagePayout: '',
  mariageGratuitPayout: '',
  loto3Payout: '',
  loto4Payout: '',
  loto5Payout: '',
};

function ResetOption({
  checked,
  onChange,
  label,
  description,
  danger = false,
  disabled = false,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  description?: string;
  danger?: boolean;
  disabled?: boolean;
}) {
  return (
    <label
      className={`flex items-start gap-2.5 p-3 rounded-xl border transition ${
        disabled
          ? 'opacity-50 cursor-not-allowed bg-roe-dark/40 border-roe-border/40'
          : checked
            ? danger
              ? 'bg-rose-500/10 border-rose-500/40 cursor-pointer'
              : 'bg-roe-gold/10 border-roe-gold/40 cursor-pointer'
            : 'bg-roe-dark/70 border-roe-border/60 hover:border-roe-border cursor-pointer'
      }`}
    >
      <input
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
        className={`mt-0.5 w-4 h-4 rounded ${danger ? 'accent-rose-500' : 'accent-roe-gold'}`}
      />
      <span className="min-w-0">
        <span className={`block text-xs font-semibold ${danger ? 'text-rose-300' : 'text-white'}`}>
          {label}
        </span>
        {description && (
          <span className="block text-[10px] text-roe-textMuted mt-0.5 leading-relaxed">
            {description}
          </span>
        )}
      </span>
    </label>
  );
}

export default function SettingsPage() {
  const router = useRouter();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Configuration Loterie / Borlette
  const [companyName, setCompanyName] = useState('ROE BOLET');
  const [companySlogan, setCompanySlogan] = useState('Juétwèt');
  const [companyPhone, setCompanyPhone] = useState('42327120');
  const [companyAddress, setCompanyAddress] = useState('Port-au-Prince, Haïti');
  const [bankRef, setBankRef] = useState('Bank 6');
  const [logoUrl, setLogoUrl] = useState('');
  const [ticketHeaderNote, setTicketHeaderNote] = useState('*** ORIGINAL FICHE ***');
  const [ticketFooterNote, setTicketFooterNote] = useState('FICH SA VALAB SELMAN POU 90 JOU. FICHE PAYABLE AU PORTEUR.');
  const [ticketProviderInfo, setTicketProviderInfo] = useState('ROE-TECH');
  const [ticketValidityDays, setTicketValidityDays] = useState(90);
  const [mariageGratuitNote, setMariageGratuitNote] = useState('MARYAJ GRATIS 1500 GDES');
  const [payoutInputs, setPayoutInputs] = useState<Record<PayoutKey, string>>({
    ...EMPTY_PAYOUT_INPUTS,
  });

  // Devise
  const [activeCurrency, setActiveCurrency] = useState('HTG');

  // Période de prévisualisation du ticket (Midi vs Soir)
  const [previewPeriod, setPreviewPeriod] = useState<'MIDI' | 'SOIR'>('MIDI');

  // Changement de mot de passe administrateur
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordLoading, setPasswordLoading] = useState(false);
  const [passwordSuccess, setPasswordSuccess] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);

  // Remise à zéro paramétrable (globale ou ciblée sur un vendeur)
  const [resetMode, setResetMode] = useState<'GLOBAL' | 'VENDOR'>('GLOBAL');
  const [resetDeleteVendors, setResetDeleteVendors] = useState(false);
  const [resetDeleteSalesHistory, setResetDeleteSalesHistory] = useState(true);
  const [resetDeleteDraws, setResetDeleteDraws] = useState(true);
  const [resetDeleteBlockedNumbers, setResetDeleteBlockedNumbers] = useState(true);
  const [resetDeleteAuditLogs, setResetDeleteAuditLogs] = useState(true);
  const [resetDeleteDevices, setResetDeleteDevices] = useState(false);
  const [resetDeleteCommissions, setResetDeleteCommissions] = useState(false);
  const [resetVendorBalances, setResetVendorBalances] = useState(true);
  const [resetMinBetAmounts, setResetMinBetAmounts] = useState(false);
  const [resetLoading, setResetLoading] = useState(false);
  const [resetResultMessage, setResetResultMessage] = useState<string | null>(null);
  const [showResetConfirmModal, setShowResetConfirmModal] = useState(false);

  // Remise à zéro des données d'un seul vendeur
  const [resetVendors, setResetVendors] = useState<any[]>([]);
  const [resetVendorsLoading, setResetVendorsLoading] = useState(false);
  const [vendorResetId, setVendorResetId] = useState('');
  const [vendorResetTickets, setVendorResetTickets] = useState(true);
  const [vendorResetTransactions, setVendorResetTransactions] = useState(true);
  const [vendorResetBalance, setVendorResetBalance] = useState(true);
  const [vendorResetDevices, setVendorResetDevices] = useState(false);
  const [vendorResetCommissions, setVendorResetCommissions] = useState(false);
  const [vendorResetForce, setVendorResetForce] = useState(false);
  const [vendorResetLoading, setVendorResetLoading] = useState(false);
  const [vendorResetResultMessage, setVendorResetResultMessage] = useState<string | null>(null);

  const fetchSettings = async () => {
    try {
      const res = await api.get('/api/v1/settings');
      if (res) {
        if (res.defaultCurrency) setActiveCurrency(res.defaultCurrency);
        if (res.lottery) {
          setCompanyName(res.lottery.companyName || 'ROE BOLET');
          setCompanySlogan(res.lottery.companySlogan || 'Juétwèt');
          setCompanyPhone(res.lottery.companyPhone || '42327120');
          setCompanyAddress(res.lottery.companyAddress || 'Port-au-Prince, Haïti');
          setBankRef(res.lottery.bankRef || 'Bank 6');
          setLogoUrl(res.lottery.logoUrl || '');
          setTicketHeaderNote(res.lottery.ticketHeaderNote || '*** ORIGINAL FICHE ***');
          setTicketFooterNote(res.lottery.ticketFooterNote || 'FICH SA VALAB SELMAN POU 90 JOU. FICHE PAYABLE AU PORTEUR.');
          setTicketProviderInfo(res.lottery.ticketProviderInfo || 'ROE-TECH');
          setTicketValidityDays(res.lottery.ticketValidityDays || 90);
          setMariageGratuitNote(res.lottery.mariageGratuitNote || 'MARYAJ GRATIS 1500 GDES');

          const fixedPayouts = res.lottery.fixedPayouts || {};
          setPayoutInputs({
            firstLotPayout: fixedPayouts.firstLotPayout !== undefined ? String(fixedPayouts.firstLotPayout) : '',
            secondLotPayout: fixedPayouts.secondLotPayout !== undefined ? String(fixedPayouts.secondLotPayout) : '',
            thirdLotPayout: fixedPayouts.thirdLotPayout !== undefined ? String(fixedPayouts.thirdLotPayout) : '',
            mariagePayout: fixedPayouts.mariagePayout !== undefined ? String(fixedPayouts.mariagePayout) : '',
            mariageGratuitPayout:
              fixedPayouts.mariageGratuitPayout !== undefined
                ? String(fixedPayouts.mariageGratuitPayout)
                : res.lottery.mariageGratuitPayout !== undefined
                  ? String(res.lottery.mariageGratuitPayout)
                  : '',
            loto3Payout: fixedPayouts.loto3Payout !== undefined ? String(fixedPayouts.loto3Payout) : '',
            loto4Payout: fixedPayouts.loto4Payout !== undefined ? String(fixedPayouts.loto4Payout) : '',
            loto5Payout: fixedPayouts.loto5Payout !== undefined ? String(fixedPayouts.loto5Payout) : '',
          });
        }
      }
    } catch (err: any) {
      console.error('Erreur chargement paramètres:', err);
    } finally {
      setLoading(false);
    }
  };

  const fetchResetVendors = async () => {
    setResetVendorsLoading(true);
    try {
      const res = await api.get('/api/v1/admin/vendors?limit=500');
      setResetVendors(res.items || []);
    } catch (err: any) {
      console.error('Erreur chargement vendeurs pour remise à zéro:', err);
    } finally {
      setResetVendorsLoading(false);
    }
  };

  useEffect(() => {
    const token = localStorage.getItem('roe_access_token');
    if (!token) {
      router.push('/login');
      return;
    }
    fetchSettings();
  }, []);

  useEffect(() => {
    if (resetMode === 'VENDOR' && resetVendors.length === 0) {
      fetchResetVendors();
    }
  }, [resetMode]);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSuccessMessage(null);
    setErrorMessage(null);

    try {
      const payoutPayload: Partial<Record<PayoutKey, number>> = {};
      for (const field of PAYOUT_FIELDS) {
        const raw = payoutInputs[field.key];
        if (raw === '' || raw === null || raw === undefined) continue;

        const amount = Number(raw);
        if (!Number.isFinite(amount) || amount < 0) {
          throw new Error(`Montant invalide pour « ${field.label} ».`);
        }
        payoutPayload[field.key] = amount;
      }

      await api.patch('/api/v1/settings/lottery', {
        companyName,
        companySlogan,
        companyPhone,
        companyAddress,
        bankRef,
        logoUrl,
        ticketHeaderNote,
        ticketFooterNote,
        ticketProviderInfo,
        ticketValidityDays: Number(ticketValidityDays),
        mariageGratuitNote,
        ...payoutPayload,
      });

      setSuccessMessage('✅ Paramètres de la Loterie enregistrés avec succès ! Tous les tickets POS appliqueront ces informations immédiatement.');
      setTimeout(() => setSuccessMessage(null), 5000);

      // Recharger pour afficher les montants réellement enregistrés (et la
      // mention Mariage Gratis mise à jour côté serveur).
      await fetchSettings().catch(() => {});
    } catch (err: any) {
      setErrorMessage(err.message || 'Erreur lors de l’enregistrement des paramètres');
    } finally {
      setSaving(false);
    }
  };

  const handleResetPayouts = async () => {
    const confirmed = window.confirm(
      'Revenir aux anciens multiplicateurs de gains par loterie ? Les montants fixes globaux seront supprimés. Les gains déjà calculés sur les anciens tickets ne changent pas.',
    );
    if (!confirmed) return;

    setSaving(true);
    setSuccessMessage(null);
    setErrorMessage(null);
    try {
      await api.patch('/api/v1/settings/payouts/reset', {});
      setPayoutInputs({ ...EMPTY_PAYOUT_INPUTS });
      setSuccessMessage('✅ Montants fixes supprimés. Le système utilise de nouveau les multiplicateurs configurés par loterie.');
      setTimeout(() => setSuccessMessage(null), 6000);
      await fetchSettings();
    } catch (err: any) {
      setErrorMessage(err.message || 'Erreur lors de la réinitialisation des montants fixes.');
    } finally {
      setSaving(false);
    }
  };

  const handleCurrencyChange = async (currency: 'HTG' | 'USD') => {
    try {
      await api.patch('/api/v1/settings/currency', { currency });
      setActiveCurrency(currency);
    } catch (err: any) {
      alert(err.message || 'Impossible de changer la devise');
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordError(null);
    setPasswordSuccess(null);

    if (!newPassword || newPassword.length < 6) {
      setPasswordError('Le nouveau mot de passe doit comporter au moins 6 caractères.');
      return;
    }

    if (newPassword !== confirmPassword) {
      setPasswordError('La confirmation ne correspond pas au nouveau mot de passe.');
      return;
    }

    setPasswordLoading(true);
    try {
      const res = await api.patch('/api/v1/auth/change-password', {
        currentPassword: currentPassword || undefined,
        newPassword,
      });
      setPasswordSuccess(res?.message || 'Mot de passe modifié avec succès !');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setTimeout(() => setPasswordSuccess(null), 6000);
    } catch (err: any) {
      setPasswordError(err.message || 'Erreur lors du changement de mot de passe.');
    } finally {
      setPasswordLoading(false);
    }
  };

  const handleResetPlatform = async () => {
    setResetLoading(true);
    setResetResultMessage(null);
    setErrorMessage(null);

    try {
      const res = await api.post('/api/v1/settings/reset-platform', {
        deleteVendors: resetDeleteVendors,
        deleteDevices: resetDeleteVendors ? true : resetDeleteDevices,
        deleteSalesHistory: resetDeleteVendors ? true : resetDeleteSalesHistory,
        deleteDraws: resetDeleteVendors ? true : resetDeleteDraws,
        deleteBlockedNumbers: resetDeleteBlockedNumbers,
        deleteCommissions: resetDeleteVendors ? true : resetDeleteCommissions,
        deleteAuditLogs: resetDeleteAuditLogs,
        resetVendorBalances: resetDeleteVendors ? false : resetVendorBalances,
        resetMinBetAmounts: resetMinBetAmounts,
      });
      setShowResetConfirmModal(false);
      setResetResultMessage(
        res?.message ||
          '✅ Remise à zéro effectuée avec succès.',
      );
      setTimeout(() => setResetResultMessage(null), 12000);
    } catch (err: any) {
      setErrorMessage(err.message || 'Erreur lors de la remise à zéro de la base de données.');
    } finally {
      setResetLoading(false);
    }
  };

  const handleResetVendor = async () => {
    if (!vendorResetId) {
      setErrorMessage('Sélectionnez un vendeur avant de lancer la remise à zéro.');
      return;
    }

    setVendorResetLoading(true);
    setVendorResetResultMessage(null);
    setErrorMessage(null);

    try {
      const res = await api.post(`/api/v1/admin/vendors/${vendorResetId}/reset-data`, {
        deleteTickets: vendorResetTickets,
        deleteTransactions: vendorResetTickets ? true : vendorResetTransactions,
        deleteDevices: vendorResetDevices,
        resetCommissions: vendorResetCommissions,
        resetBalance: vendorResetBalance,
        force: vendorResetForce,
      });
      setShowResetConfirmModal(false);
      setVendorResetResultMessage(
        res?.message || '✅ Les données du vendeur ont été réinitialisées.',
      );
      setTimeout(() => setVendorResetResultMessage(null), 12000);
      await fetchResetVendors();
    } catch (err: any) {
      setErrorMessage(err.message || 'Erreur lors de la remise à zéro du vendeur.');
    } finally {
      setVendorResetLoading(false);
    }
  };

  const handleConfirmReset = () => {
    if (resetMode === 'GLOBAL') {
      handleResetPlatform();
    } else {
      handleResetVendor();
    }
  };

  const selectedResetVendor = resetVendors.find((vendor) => vendor.id === vendorResetId);

  const globalResetHasAction =
    resetDeleteVendors ||
    resetDeleteSalesHistory ||
    resetDeleteDraws ||
    resetDeleteBlockedNumbers ||
    resetDeleteAuditLogs ||
    resetDeleteDevices ||
    resetDeleteCommissions ||
    resetVendorBalances ||
    resetMinBetAmounts;

  const vendorResetHasAction =
    vendorResetTickets ||
    vendorResetTransactions ||
    vendorResetBalance ||
    vendorResetDevices ||
    vendorResetCommissions;

  return (
    <div className="min-h-screen bg-roe-dark text-white font-sans flex">
      <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />

      <div className="flex-1 lg:pl-72 flex flex-col min-h-screen min-w-0 overflow-x-hidden">
        <Header
          onToggleSidebar={() => setSidebarOpen(!sidebarOpen)}
          title="Paramètres de la Loterie"
          onRefresh={fetchSettings}
          currency={activeCurrency}
          onCurrencyChange={handleCurrencyChange}
        />

        <main className="flex-1 p-3.5 sm:p-6 md:p-8 space-y-6 md:space-y-8 max-w-7xl w-full mx-auto">
          {/* Bannière et Titre */}
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-roe-surface p-5 rounded-2xl border border-roe-border/60 shadow-xl">
            <div>
              <div className="flex items-center gap-2">
                <Sliders className="text-roe-gold" size={26} />
                <h1 className="text-xl sm:text-2xl font-black text-white tracking-wide">
                  Configuration Loterie & Impression des Fiches
                </h1>
              </div>
              <p className="text-xs sm:text-sm text-roe-textMuted mt-1">
                Personnalisez le nom commercial de la borlette, l'entête, les coordonnées et les mentions légales pour les reçus thermiques.
              </p>
            </div>

            <button
              onClick={handleSaveSettings}
              disabled={saving}
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-roe-gold to-roe-goldDark text-roe-bg font-black text-xs sm:text-sm shadow-lg hover:scale-105 transition"
            >
              {saving ? <RefreshCw size={16} className="animate-spin" /> : <Save size={16} />}
              {saving ? 'Enregistrement...' : 'Enregistrer les Modifications'}
            </button>
          </div>

          {successMessage && (
            <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs sm:text-sm flex items-center gap-3">
              <CheckCircle2 size={20} className="flex-shrink-0" />
              <span>{successMessage}</span>
            </div>
          )}

          {errorMessage && (
            <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs sm:text-sm flex items-center gap-3">
              <AlertTriangle size={20} className="flex-shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* DEUX COLONNES : FORMULAIRE À GAUCHE & APERÇU TICKET THERMIQUE À DROITE */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* COLONNE GAUCHE (7 COLONNES) */}
            <div className="lg:col-span-7 space-y-6">
              {/* Carte 0 (En haut) : Sécurité & Mot de passe Super Admin */}
              <form onSubmit={handleChangePassword} className="bg-roe-surface p-5 sm:p-6 rounded-2xl border border-roe-gold/50 space-y-4 shadow-xl">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm sm:text-base font-bold text-roe-gold flex items-center gap-2">
                    <KeyRound size={18} /> Sécurité & Modification du Mot de Passe Super Admin
                  </h2>
                  <span className="text-[11px] font-bold text-roe-gold bg-roe-gold/15 px-2.5 py-1 rounded-lg border border-roe-gold/40">
                    Super Admin
                  </span>
                </div>

                <p className="text-xs text-roe-textMuted">
                  Modifiez le mot de passe de connexion du compte Super Administrateur principal.
                </p>

                {passwordSuccess && (
                  <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs flex items-center gap-2.5">
                    <CheckCircle2 size={16} className="flex-shrink-0" />
                    <span>{passwordSuccess}</span>
                  </div>
                )}

                {passwordError && (
                  <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs flex items-center gap-2.5">
                    <AlertTriangle size={16} className="flex-shrink-0" />
                    <span>{passwordError}</span>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-roe-textMuted mb-1.5">
                      Mot de passe actuel (optionnel)
                    </label>
                    <input
                      type="password"
                      placeholder="••••••••"
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      className="w-full bg-roe-dark border border-roe-border/70 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-roe-gold"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-roe-gold mb-1.5">
                      Nouveau mot de passe *
                    </label>
                    <input
                      type="password"
                      required
                      placeholder="Min. 6 caractères"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      className="w-full bg-roe-dark border border-roe-border/70 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-roe-gold"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-white mb-1.5">
                      Confirmer nouveau *
                    </label>
                    <input
                      type="password"
                      required
                      placeholder="Confirmer"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      className="w-full bg-roe-dark border border-roe-border/70 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-roe-gold"
                    />
                  </div>
                </div>

                <div className="flex justify-end pt-2">
                  <button
                    type="submit"
                    disabled={passwordLoading}
                    className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-roe-gold text-roe-bg font-black text-xs shadow-md hover:scale-[1.02] transition"
                  >
                    {passwordLoading ? <RefreshCw size={14} className="animate-spin" /> : <Lock size={14} />}
                    {passwordLoading ? 'Mise à jour...' : 'Modifier le mot de passe Super Admin'}
                  </button>
                </div>
              </form>

              {/* FORMULAIRE DE CONFIGURATION */}
              <form onSubmit={handleSaveSettings} className="space-y-6">
              {/* Carte 1 : Identité de la Loterie / Borlette */}
              <div className="bg-roe-surface p-5 sm:p-6 rounded-2xl border border-roe-border/60 space-y-4 shadow-xl">
                <h2 className="text-sm sm:text-base font-bold text-roe-gold flex items-center gap-2">
                  <Building2 size={18} /> Identité de la Loterie / Borlette
                </h2>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-roe-textMuted mb-1.5">
                      Nom de la Borlette / Loterie *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="Ex: ST JN BAPTISTE LOTTO ou ROE BOLET"
                      value={companyName}
                      onChange={(e) => setCompanyName(e.target.value)}
                      className="w-full bg-roe-dark border border-roe-border/70 rounded-xl px-3.5 py-2.5 text-xs font-bold text-white focus:outline-none focus:border-roe-gold"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-roe-textMuted mb-1.5">
                      Slogan / Sous-titre
                    </label>
                    <input
                      type="text"
                      placeholder="Ex: Juétwèt ou La Reine des Loteries"
                      value={companySlogan}
                      onChange={(e) => setCompanySlogan(e.target.value)}
                      className="w-full bg-roe-dark border border-roe-border/70 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-roe-gold"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-roe-textMuted mb-1.5">
                      Téléphone / Contact POS
                    </label>
                    <input
                      type="text"
                      placeholder="Ex: 42327120 ou +509 3700-0000"
                      value={companyPhone}
                      onChange={(e) => setCompanyPhone(e.target.value)}
                      className="w-full bg-roe-dark border border-roe-border/70 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-roe-gold"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-roe-textMuted mb-1.5">
                      Banque / Succursale / Réf
                    </label>
                    <input
                      type="text"
                      placeholder="Ex: bank 6 ou 145-106"
                      value={bankRef}
                      onChange={(e) => setBankRef(e.target.value)}
                      className="w-full bg-roe-dark border border-roe-border/70 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-roe-gold"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-roe-textMuted mb-1.5">
                    Adresse ou Siège Central
                  </label>
                  <input
                    type="text"
                    placeholder="Ex: Port-au-Prince, Haïti"
                    value={companyAddress}
                    onChange={(e) => setCompanyAddress(e.target.value)}
                    className="w-full bg-roe-dark border border-roe-border/70 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-roe-gold"
                  />
                </div>

                {/* Logo Officiel de la Borlette */}
                <div className="pt-3 border-t border-roe-border/50">
                  <div className="flex items-center justify-between mb-2">
                    <label className="text-xs font-bold text-white flex items-center gap-1.5">
                      <ImageIcon size={15} className="text-roe-gold" /> Logo Officiel de la Borlette
                    </label>
                    <span className="text-[11px] text-roe-textMuted">PNG, JPG, SVG, WebP (Max 5 Mo)</span>
                  </div>

                  <div className="flex flex-col sm:flex-row items-center gap-4 p-3.5 bg-roe-dark/70 rounded-xl border border-roe-border/60">
                    {/* Zone de prévisualisation du Logo */}
                    <div className="w-20 h-20 rounded-xl bg-white/5 border border-dashed border-roe-border flex items-center justify-center overflow-hidden flex-shrink-0 relative">
                      <img
                        src={logoUrl || '/logo.png'}
                        alt="Logo Borlette"
                        className="w-full h-full object-contain p-1"
                      />
                    </div>

                    {/* Actions d'upload et URL */}
                    <div className="flex-1 w-full space-y-2.5">
                      <div className="flex items-center gap-2">
                        <label className="flex items-center gap-2 px-3.5 py-2 rounded-lg bg-roe-gold/15 hover:bg-roe-gold/25 text-roe-gold border border-roe-gold/40 text-xs font-bold cursor-pointer transition">
                          <Upload size={14} />
                          <span>Choisir un logo...</span>
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              if (file) {
                                if (file.size > 5 * 1024 * 1024) {
                                  alert('L’image ne doit pas dépasser 5 Mo.');
                                  return;
                                }
                                const reader = new FileReader();
                                reader.onload = (ev) => {
                                  const result = ev.target?.result as string;
                                  if (result) setLogoUrl(result);
                                };
                                reader.readAsDataURL(file);
                              }
                            }}
                          />
                        </label>

                        {logoUrl && (
                          <button
                            type="button"
                            onClick={() => setLogoUrl('')}
                            className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/30 text-xs font-bold transition"
                          >
                            <Trash2 size={13} />
                            <span>Supprimer</span>
                          </button>
                        )}
                      </div>

                      <input
                        type="url"
                        placeholder="Ou collez une URL d'image directe (https://...)"
                        value={logoUrl}
                        onChange={(e) => setLogoUrl(e.target.value)}
                        className="w-full bg-roe-dark border border-roe-border/70 rounded-lg px-3 py-2 text-xs text-white placeholder-roe-textMuted/60 focus:outline-none focus:border-roe-gold font-mono"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Carte 2 : En-tête & Pied de page Ticket Thermique */}
              <div className="bg-roe-surface p-5 sm:p-6 rounded-2xl border border-roe-border/60 space-y-4 shadow-xl">
                <h2 className="text-sm sm:text-base font-bold text-roe-gold flex items-center gap-2">
                  <Printer size={18} /> Modèle du Ticket Thermique
                </h2>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-roe-textMuted mb-1.5">
                      Mention d'En-tête Ticket
                    </label>
                    <input
                      type="text"
                      placeholder="Ex: *** ORIGINAL FICHE ***"
                      value={ticketHeaderNote}
                      onChange={(e) => setTicketHeaderNote(e.target.value)}
                      className="w-full bg-roe-dark border border-roe-border/70 rounded-xl px-3.5 py-2.5 text-xs font-mono text-white focus:outline-none focus:border-roe-gold"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-roe-textMuted mb-1.5">
                      Validité du Ticket (Jours)
                    </label>
                    <input
                      type="number"
                      min="1"
                      max="365"
                      value={ticketValidityDays}
                      onChange={(e) => setTicketValidityDays(Number(e.target.value))}
                      className="w-full bg-roe-dark border border-roe-border/70 rounded-xl px-3.5 py-2.5 text-xs font-mono font-bold text-white focus:outline-none focus:border-roe-gold"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-roe-textMuted mb-1.5">
                    Mention Spéciale sur Ticket
                  </label>
                  <input
                    type="text"
                    placeholder="Ex: MARYAJ GRATIS 1500 GDES"
                    value={mariageGratuitNote}
                    onChange={(e) => setMariageGratuitNote(e.target.value)}
                    className="w-full bg-roe-dark border border-roe-border/70 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-roe-gold"
                  />
                  <p className="text-[10px] text-gray-400 mt-1">Mention imprimée en bas de chaque fiche remise au client.</p>
                </div>

                <div>
                  <label className="block text-xs font-bold text-roe-textMuted mb-1.5">
                    Texte Légal de Pied de Page (Footer)
                  </label>
                  <textarea
                    rows={3}
                    placeholder="Ex: FICH SA VALAB SELMAN POU 90 JOU. FICHE PAYABLE AU PORTEUR."
                    value={ticketFooterNote}
                    onChange={(e) => setTicketFooterNote(e.target.value)}
                    className="w-full bg-roe-dark border border-roe-border/70 rounded-xl p-3 text-xs text-white focus:outline-none focus:border-roe-gold"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-roe-textMuted mb-1.5">
                    Signature Fournisseur Informatique (Crédit Système)
                  </label>
                  <input
                    type="text"
                    placeholder="Ex: SGL-TECH / ROE-TECH"
                    value={ticketProviderInfo}
                    onChange={(e) => setTicketProviderInfo(e.target.value)}
                    className="w-full bg-roe-dark border border-roe-border/70 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-roe-gold"
                  />
                </div>
              </div>

              {/* Carte 3 : Montants fixes des gains par jeu */}
              <div className="bg-roe-surface p-5 sm:p-6 rounded-2xl border border-roe-gold/50 space-y-4 shadow-xl">
                <div className="flex items-center justify-between gap-3">
                  <h2 className="text-sm sm:text-base font-bold text-roe-gold flex items-center gap-2">
                    <Sparkles size={18} /> Montants Fixes des Gains par Jeu
                  </h2>
                  <span className="text-[10px] font-bold text-roe-gold bg-roe-gold/15 px-2.5 py-1 rounded-lg border border-roe-gold/40 whitespace-nowrap">
                    Global · {activeCurrency}
                  </span>
                </div>

                <p className="text-xs text-roe-textMuted leading-relaxed">
                  Saisissez le montant exact versé au gagnant, quelle que soit la mise du client.
                  Ces montants s'appliquent aux 6 loteries. Un champ vide conserve le montant
                  déjà enregistré (ou l'ancien calcul par multiplicateur s'il n'y en a pas encore).
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  {PAYOUT_FIELDS.map((field) => (
                    <div key={field.key} className="p-3 rounded-xl bg-roe-dark/70 border border-roe-border/60">
                      <label className="block text-xs font-bold text-white mb-1.5">
                        {field.label}
                      </label>
                      <div className="flex items-center bg-roe-surface border border-roe-border/70 rounded-xl px-3 py-2 focus-within:border-roe-gold">
                        <input
                          type="number"
                          min="0"
                          step="50"
                          placeholder={field.placeholder}
                          value={payoutInputs[field.key]}
                          onChange={(e) =>
                            setPayoutInputs((prev) => ({
                              ...prev,
                              [field.key]: e.target.value,
                            }))
                          }
                          className="w-full bg-transparent text-xs font-mono font-bold text-white focus:outline-none"
                        />
                        <span className="text-[10px] font-bold text-roe-textMuted ml-2">
                          {activeCurrency}
                        </span>
                      </div>
                      <p className="text-[10px] text-gray-400 mt-1">{field.hint}</p>
                    </div>
                  ))}
                </div>

                <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-[11px] text-amber-200 flex items-start gap-2">
                  <AlertTriangle size={15} className="text-amber-400 shrink-0 mt-0.5" />
                  <span>
                    Les tickets déjà publiés ne sont pas recalculés. Le nouveau montant s'applique
                    aux prochains tirages publiés. Vérifiez les montants avant d'enregistrer.
                  </span>
                </div>

                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={handleResetPayouts}
                    disabled={saving}
                    className="px-4 py-2 rounded-xl bg-roe-dark border border-roe-border/70 text-roe-textMuted hover:text-white text-xs font-bold transition disabled:opacity-50"
                  >
                    Revenir aux anciens multiplicateurs
                  </button>
                </div>
              </div>
            </form>

            {/* Carte 4 : Remise à Zéro Paramétrable */}
            <div className="bg-roe-surface p-5 sm:p-6 rounded-2xl border border-rose-500/40 space-y-4 shadow-xl">
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-sm sm:text-base font-bold text-rose-400 flex items-center gap-2">
                  <Trash2 size={18} /> Remise à Zéro Paramétrable
                </h2>
                <span className="text-[11px] font-bold text-rose-400 bg-rose-500/15 px-2.5 py-1 rounded-lg border border-rose-500/30 whitespace-nowrap">
                  Zone sensible
                </span>
              </div>

              <p className="text-xs text-roe-textMuted leading-relaxed">
                Choisissez ce qui doit être effacé. Le compte Super Admin et les loteries officielles
                sont toujours conservés. Vous pouvez réinitialiser toute la plateforme en gardant les
                vendeurs, ou cibler uniquement les données d'un vendeur.
              </p>

              <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-roe-dark/70 border border-roe-border/60">
                <button
                  type="button"
                  onClick={() => setResetMode('GLOBAL')}
                  className={`px-3 py-2 rounded-lg text-xs font-bold transition ${
                    resetMode === 'GLOBAL'
                      ? 'bg-rose-600 text-white shadow'
                      : 'text-roe-textMuted hover:text-white'
                  }`}
                >
                  Toute la plateforme
                </button>
                <button
                  type="button"
                  onClick={() => setResetMode('VENDOR')}
                  className={`px-3 py-2 rounded-lg text-xs font-bold transition ${
                    resetMode === 'VENDOR'
                      ? 'bg-amber-500 text-roe-bg shadow'
                      : 'text-roe-textMuted hover:text-white'
                  }`}
                >
                  Un seul vendeur
                </button>
              </div>

              {resetResultMessage && (
                <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs flex items-center gap-2.5">
                  <CheckCircle2 size={16} className="flex-shrink-0" />
                  <span>{resetResultMessage}</span>
                </div>
              )}

              {vendorResetResultMessage && (
                <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs flex items-center gap-2.5">
                  <CheckCircle2 size={16} className="flex-shrink-0" />
                  <span>{vendorResetResultMessage}</span>
                </div>
              )}

              {resetMode === 'GLOBAL' ? (
                <div className="space-y-3">
                  <ResetOption
                    checked={resetDeleteVendors}
                    onChange={(checked) => {
                      setResetDeleteVendors(checked);
                      if (checked) {
                        setResetDeleteSalesHistory(true);
                        setResetDeleteDraws(true);
                      }
                    }}
                    danger
                    label="Supprimer aussi tous les comptes vendeurs"
                    description="Les utilisateurs vendeurs, terminaux, tickets, transactions et commissions liés seront supprimés."
                  />

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <ResetOption
                      checked={resetDeleteSalesHistory || resetDeleteVendors}
                      onChange={(checked) => {
                        setResetDeleteSalesHistory(checked);
                        if (!checked) setResetDeleteDraws(false);
                      }}
                      disabled={resetDeleteVendors}
                      label="Historique des ventes"
                      description={
                        resetDeleteVendors
                          ? 'Obligatoire lors de la suppression des vendeurs.'
                          : 'Supprime tous les tickets et toutes les transactions.'
                      }
                    />
                    <ResetOption
                      checked={resetDeleteDraws || resetDeleteVendors}
                      onChange={(checked) => {
                        setResetDeleteDraws(checked);
                        if (checked) setResetDeleteSalesHistory(true);
                      }}
                      disabled={resetDeleteVendors || !resetDeleteSalesHistory}
                      label="Tirages"
                      description={
                        resetDeleteSalesHistory || resetDeleteVendors
                          ? 'Supprime tous les tirages et leurs résultats.'
                          : 'Nécessite la suppression de l’historique des ventes.'
                      }
                    />
                    <ResetOption
                      checked={resetDeleteBlockedNumbers}
                      onChange={setResetDeleteBlockedNumbers}
                      label="Numéros bloqués"
                      description="Supprime les blocages et plafonds par numéro."
                    />
                    <ResetOption
                      checked={resetDeleteAuditLogs}
                      onChange={setResetDeleteAuditLogs}
                      label="Journaux d’audit"
                      description="Purge l’historique des actions administratives."
                    />
                    {!resetDeleteVendors && (
                      <>
                        <ResetOption
                          checked={resetVendorBalances}
                          onChange={setResetVendorBalances}
                          label="Soldes vendeurs"
                          description="Remet le solde disponible de chaque vendeur à 0 G."
                        />
                        <ResetOption
                          checked={resetDeleteDevices}
                          onChange={setResetDeleteDevices}
                          label="Terminaux Android"
                          description="Les vendeurs devront réassocier leur terminal."
                        />
                        <ResetOption
                          checked={resetDeleteCommissions}
                          onChange={setResetDeleteCommissions}
                          label="Taux de commission"
                          description="Supprime les taux personnalisés par vendeur."
                        />
                      </>
                    )}
                    <ResetOption
                      checked={resetMinBetAmounts}
                      onChange={setResetMinBetAmounts}
                      label="Mises minimum à 1 G"
                      description="Écrase les mises minimum configurées sur chaque jeu."
                    />
                  </div>

                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => setShowResetConfirmModal(true)}
                      disabled={!globalResetHasAction || resetLoading}
                      className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-black text-xs shadow-lg transition disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      <Trash2 size={14} />
                      Lancer la remise à zéro globale
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-bold text-roe-textMuted mb-1.5">
                      Vendeur à réinitialiser
                    </label>
                    <select
                      value={vendorResetId}
                      onChange={(e) => setVendorResetId(e.target.value)}
                      className="w-full bg-roe-dark border border-roe-border/70 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-amber-400"
                    >
                      <option value="">
                        {resetVendorsLoading ? 'Chargement des vendeurs...' : 'Sélectionnez un vendeur...'}
                      </option>
                      {resetVendors.map((vendor) => (
                        <option key={vendor.id} value={vendor.id}>
                          {vendor.vendorCode} — {vendor.fullName}
                        </option>
                      ))}
                    </select>
                    {selectedResetVendor && (
                      <p className="text-[11px] text-roe-textMuted mt-1.5">
                        Solde actuel :{' '}
                        <span className="font-mono font-bold text-roe-gold">
                          {Number(selectedResetVendor.currentBalance || 0).toFixed(2)} {activeCurrency}
                        </span>
                        {Number(selectedResetVendor.unpaidPrizesAmount || 0) > 0 && (
                          <span className="text-amber-300 font-bold">
                            {' '}• Gains impayés :{' '}
                            {Number(selectedResetVendor.unpaidPrizesAmount).toFixed(2)} {activeCurrency}
                          </span>
                        )}
                      </p>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <ResetOption
                      checked={vendorResetTickets}
                      onChange={setVendorResetTickets}
                      label="Tickets du vendeur"
                      description="Supprime toutes ses fiches de vente."
                    />
                    <ResetOption
                      checked={vendorResetTickets || vendorResetTransactions}
                      onChange={setVendorResetTransactions}
                      disabled={vendorResetTickets}
                      label="Transactions du vendeur"
                      description={
                        vendorResetTickets
                          ? 'Inclus automatiquement avec la suppression des tickets.'
                          : 'Supprime son grand livre financier.'
                      }
                    />
                    <ResetOption
                      checked={vendorResetBalance}
                      onChange={setVendorResetBalance}
                      label="Remettre le solde à 0 G"
                      description="Le solde disponible du vendeur sera remis à zéro."
                    />
                    <ResetOption
                      checked={vendorResetDevices}
                      onChange={setVendorResetDevices}
                      label="Supprimer ses terminaux"
                      description="Révoque l’accès des appareils liés à ce vendeur."
                    />
                    <ResetOption
                      checked={vendorResetCommissions}
                      onChange={setVendorResetCommissions}
                      label="Taux de commission"
                      description="Supprime ses taux personnalisés."
                    />
                    <ResetOption
                      checked={vendorResetForce}
                      onChange={setVendorResetForce}
                      danger
                      label="Forcer malgré les gains impayés"
                      description="Supprime aussi les gains gagnants non encore payés."
                    />
                  </div>

                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => setShowResetConfirmModal(true)}
                      disabled={!vendorResetId || !vendorResetHasAction || vendorResetLoading}
                      className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-roe-bg font-black text-xs shadow-lg transition disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      <Trash2 size={14} />
                      Réinitialiser ce vendeur
                    </button>
                  </div>
                </div>
              )}
            </div>

            {showResetConfirmModal && (
              <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
                <div className="bg-roe-surface border border-rose-500/50 rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-2xl">
                  <div className="flex items-center gap-3 text-rose-400">
                    <AlertTriangle size={26} />
                    <h3 className="text-base font-black text-white">
                      {resetMode === 'GLOBAL'
                        ? 'Confirmer la Réinitialisation Globale ?'
                        : 'Confirmer la Réinitialisation du Vendeur ?'}
                    </h3>
                  </div>

                  {resetMode === 'GLOBAL' ? (
                    <div className="space-y-3 text-xs text-roe-textMuted leading-relaxed">
                      <p>
                        {resetDeleteVendors
                          ? 'Cette action va supprimer définitivement les comptes vendeurs sélectionnés et les données choisies ci-dessous.'
                          : 'Les comptes vendeurs seront conservés. Les données suivantes seront traitées :'}
                      </p>
                      <ul className="list-disc pl-5 space-y-1">
                        {resetDeleteVendors && <li className="text-rose-300 font-bold">Suppression de tous les comptes vendeurs et utilisateurs vendeurs</li>}
                        {(resetDeleteSalesHistory || resetDeleteVendors) && <li>Suppression de tous les tickets et transactions</li>}
                        {(resetDeleteDraws || resetDeleteVendors) && <li>Suppression de tous les tirages et résultats</li>}
                        {resetDeleteBlockedNumbers && <li>Suppression des numéros bloqués et plafonds</li>}
                        {resetDeleteAuditLogs && <li>Purge des journaux d’audit</li>}
                        {resetDeleteDevices && <li>Suppression des terminaux Android</li>}
                        {resetDeleteCommissions && <li>Suppression des taux de commission personnalisés</li>}
                        {!resetDeleteVendors && resetVendorBalances && <li>Remise à 0 G des soldes vendeurs</li>}
                        {resetMinBetAmounts && <li>Mise minimum réappliquée à 1 G sur tous les jeux</li>}
                      </ul>
                      {resetDeleteVendors && (
                        <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 font-semibold">
                          Les vendeurs supprimés ne pourront plus se connecter. Cette action est irréversible.
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="space-y-3 text-xs text-roe-textMuted leading-relaxed">
                      <p>
                        Vendeur ciblé :{' '}
                        <span className="font-bold text-white">
                          {selectedResetVendor
                            ? `${selectedResetVendor.vendorCode} — ${selectedResetVendor.fullName}`
                            : 'Aucun vendeur sélectionné'}
                        </span>
                      </p>
                      <ul className="list-disc pl-5 space-y-1">
                        {vendorResetTickets && <li>Suppression des tickets du vendeur</li>}
                        {(vendorResetTickets || vendorResetTransactions) && (
                          <li>Suppression des transactions du vendeur</li>
                        )}
                        {vendorResetBalance && <li>Solde disponible remis à 0 G</li>}
                        {vendorResetDevices && <li>Suppression des terminaux liés</li>}
                        {vendorResetCommissions && <li>Suppression des taux de commission personnalisés</li>}
                        {vendorResetForce && <li className="text-rose-300 font-bold">Forçage des gains impayés</li>}
                      </ul>
                      <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-200 font-semibold">
                        Le compte vendeur, son identifiant et son mot de passe seront conservés.
                      </div>
                    </div>
                  )}

                  <div className="flex justify-end gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => setShowResetConfirmModal(false)}
                      disabled={resetLoading || vendorResetLoading}
                      className="px-4 py-2 rounded-xl bg-roe-dark border border-roe-border text-xs font-bold text-white hover:bg-white/5 disabled:opacity-50"
                    >
                      Annuler
                    </button>
                    <button
                      type="button"
                      onClick={handleConfirmReset}
                      disabled={
                        resetLoading ||
                        vendorResetLoading ||
                        (resetMode === 'VENDOR' && !vendorResetId)
                      }
                      className="flex items-center gap-2 px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-black shadow-lg disabled:opacity-50"
                    >
                      {resetLoading || vendorResetLoading ? (
                        <RefreshCw size={14} className="animate-spin" />
                      ) : (
                        <Trash2 size={14} />
                      )}
                      {resetLoading || vendorResetLoading
                        ? 'Traitement en cours...'
                        : resetMode === 'GLOBAL'
                          ? 'Oui, lancer la remise à zéro'
                          : 'Oui, réinitialiser ce vendeur'}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* APERÇU THERMIQUE EN TEMPS RÉEL (5 COLONNES) */}
          <div className="lg:col-span-5 sticky top-24 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-roe-gold uppercase tracking-wider flex items-center gap-1.5">
                  <Sparkles size={15} /> Aperçu Reçu Thermique POS
                </span>

                {/* Switcher de Période (Midi vs Soir) */}
                <div className="flex items-center bg-roe-surface rounded-xl p-0.5 border border-roe-border/60">
                  <button
                    type="button"
                    onClick={() => setPreviewPeriod('MIDI')}
                    className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold transition ${
                      previewPeriod === 'MIDI'
                        ? 'bg-amber-400 text-black shadow'
                        : 'text-roe-textMuted hover:text-white'
                    }`}
                  >
                    <Sun size={12} /> MIDI
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewPeriod('SOIR')}
                    className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold transition ${
                      previewPeriod === 'SOIR'
                        ? 'bg-indigo-600 text-white shadow'
                        : 'text-roe-textMuted hover:text-white'
                    }`}
                  >
                    <Moon size={12} /> SOIR
                  </button>
                </div>
              </div>

              {/* SIMULATEUR DE PAPIER THERMIQUE EXACT */}
              <div className="bg-[#f8f9fa] text-black font-mono text-xs p-5 rounded-2xl shadow-2xl border border-gray-300 relative select-none">
                {/* Logo Officiel de la Loterie */}
                <div className="text-center mb-2">
                  <div className="flex justify-center mb-1.5">
                    <img
                      src={logoUrl || '/logo.png'}
                      alt="Logo Borlette"
                      className="max-h-16 max-w-[150px] object-contain"
                    />
                  </div>
                  <div className="text-[11px] font-bold tracking-widest text-gray-700 mt-1">
                    {ticketHeaderNote || '*** ORIGINAL FICHE ***'}
                  </div>
                  <div className="text-base font-black tracking-wide uppercase mt-1">
                    {companyName || 'ROE BOLET'}
                  </div>
                  {companySlogan && (
                    <div className="text-[11px] font-semibold text-gray-700">{companySlogan}</div>
                  )}
                  <div className="text-[11px] text-gray-600 mt-0.5">
                    {bankRef ? `${bankRef} • ` : ''}Tel: {companyPhone || '42327120'}
                  </div>
                  <div className="text-[10px] text-gray-500">
                    POS: 0b274983f3351707
                  </div>
                  <div className="text-[10px] text-gray-700 font-bold">
                    Dat & Lè: {new Date().toISOString().slice(0, 10)} {previewPeriod === 'MIDI' ? '13:45:00' : '20:15:00'}
                  </div>
                </div>

                <div className="text-center my-1.5 font-bold tracking-widest text-gray-400">
                  ********************************
                </div>

                {/* Nom du Tirage avec Identification Claire MIDI / SOIR */}
                <div className="text-center font-bold text-sm uppercase">
                  NEW YORK - {previewPeriod}
                </div>
                <div className="flex justify-center my-1">
                  <span
                    className={`text-[10px] font-black px-2.5 py-0.5 rounded tracking-wider ${
                      previewPeriod === 'MIDI'
                        ? 'bg-amber-100 text-amber-950 border border-amber-300'
                        : 'bg-indigo-100 text-indigo-950 border border-indigo-300'
                    }`}
                  >
                    [ TIRAJ {previewPeriod} ]
                  </span>
                </div>
                <div className="text-center text-[11px] text-gray-600 font-bold">
                  #Ticket: ROE-{new Date().toISOString().slice(0, 10).replace(/-/g, '')}-8B0677C9
                </div>

                <div className="text-center my-1.5 font-bold tracking-widest text-gray-400">
                  ********************************
                </div>

                {/* Grille de Jeux Joués */}
                <div className="space-y-1 my-2 text-[11px]">
                  <div className="flex justify-between font-bold text-black">
                    <span>Borlette 95</span>
                    <span className="font-black">4 000 HTG</span>
                  </div>
                  <div className="flex justify-between font-bold text-black">
                    <span>Borlette 86</span>
                    <span className="font-black">4 000 HTG</span>
                  </div>
                  <div className="flex justify-between font-bold text-black">
                    <span>Mariage 95*86</span>
                    <span className="font-black">5 000 HTG</span>
                  </div>

                  <div className="text-center pt-1 font-bold text-[11px] text-black">
                    Mariage Gratuit
                  </div>
                  <div className="flex justify-between font-bold text-black">
                    <span>Mariage 45*00</span>
                    <span className="font-black">GRATUIT</span>
                  </div>
                  <div className="flex justify-between font-bold text-black">
                    <span>Mariage 09*11</span>
                    <span className="font-black">GRATUIT</span>
                  </div>
                </div>

                <div className="text-center my-1.5 font-bold tracking-widest text-gray-400">
                  ********************************
                </div>

                {/* Total */}
                <div className="flex justify-between items-center text-sm font-black pt-0.5">
                  <span>TOTAL</span>
                  <span>13 000 HTG</span>
                </div>

                <div className="text-center my-1.5 font-bold tracking-widest text-gray-400">
                  ********************************
                </div>

                {/* Code barre / Empreinte de sécurité */}
                <div className="text-center text-[9px] text-gray-500 font-mono tracking-tighter truncate">
                  Siyati: 1BAA9D6E-5097170826-0071
                </div>

                {/* Mentions Légales & Footer */}
                <div className="text-center text-[9px] text-gray-700 uppercase leading-tight mt-2 space-y-0.5">
                  <div>{ticketFooterNote || 'FICH SA VALAB SELMAN POU 90 JOU, FICHE PAYABLE AU PORTEUR'}</div>
                  {mariageGratuitNote && <div className="font-bold">{mariageGratuitNote}</div>}
                  <div className="text-[8px] text-gray-500 font-bold pt-1">{ticketProviderInfo || 'ROE-TECH'}</div>
                </div>
              </div>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
