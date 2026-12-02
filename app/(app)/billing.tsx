import { useMutation, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { ActivityIndicator, Linking, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { createCheckout, getPayment, getPayments, getPlans, getSubscription } from "@/account/api";
import { PageHeader } from "@/ui/components";
import { colors, controlSize, radii, spacing } from "@/ui/theme";

export default function BillingScreen() {
  const [error, setError] = useState("");
  const [selectedCheckoutId, setSelectedCheckoutId] = useState("");
  const subscriptionQuery = useQuery({ queryKey: ["account-subscription"], queryFn: getSubscription });
  const plansQuery = useQuery({ queryKey: ["public-plans"], queryFn: getPlans });
  const paymentsQuery = useQuery({ queryKey: ["account-payments"], queryFn: getPayments });
  const paymentQuery = useQuery({
    queryKey: ["account-payment", selectedCheckoutId],
    queryFn: () => getPayment(selectedCheckoutId),
    enabled: Boolean(selectedCheckoutId),
  });

  const checkout = useMutation({
    mutationFn: (plan: "PRO" | "BUSINESS") => createCheckout(plan),
    onSuccess: async (result) => {
      setError("");
      setSelectedCheckoutId(result.checkoutId);
      if (result.checkoutUrl) await Linking.openURL(result.checkoutUrl);
    },
    onError: (cause) => setError(cause instanceof Error ? cause.message : "Checkout could not be started."),
  });

  if (subscriptionQuery.isPending || plansQuery.isPending || paymentsQuery.isPending) {
    return (
      <ScrollView contentContainerStyle={styles.page}>
        <PageHeader title="Plans & payment" fallbackHref="/(app)" />
        <View style={styles.state}><ActivityIndicator color={colors.green} /><Text style={styles.detailTitle}>Loading billing…</Text></View>
      </ScrollView>
    );
  }

  const unavailable = subscriptionQuery.isError || plansQuery.isError || paymentsQuery.isError;

  return (
    <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.page}>
      <PageHeader title="Plans & payment" fallbackHref="/(app)" />
      <Text style={styles.subtitle}>Plan changes and checkout are confirmed by the server.</Text>
      {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
      {subscriptionQuery.isError ? <Pressable onPress={() => void subscriptionQuery.refetch()}><Text style={styles.retry}>Retry subscription</Text></Pressable> : null}
      {plansQuery.isError ? <Pressable onPress={() => void plansQuery.refetch()}><Text style={styles.retry}>Retry plans</Text></Pressable> : null}
      {paymentsQuery.isError ? <Pressable onPress={() => void paymentsQuery.refetch()}><Text style={styles.retry}>Retry payments</Text></Pressable> : null}

      {!unavailable ? (
        <>
          <View style={styles.currentPlan}>
            <View style={styles.currentPlanCopy}>
              <Text style={styles.kicker}>CURRENT PLAN</Text>
              <Text style={styles.planName}>{subscriptionQuery.data?.plan ?? "FREE"}</Text>
            </View>
            <Text style={styles.status}>{subscriptionQuery.data?.status ?? "Confirmed subscription status"}</Text>
          </View>
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Available plans</Text>
            <View style={styles.plans}>
              <PlanChoice title="Pro" detail="Advanced account and team workflows" onPress={() => checkout.mutate("PRO")} pending={checkout.isPending} />
              <PlanChoice title="Business" detail="Workspace, administration and team tools" onPress={() => checkout.mutate("BUSINESS")} pending={checkout.isPending} />
            </View>
          </View>
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Payment status</Text>
            {selectedCheckoutId ? paymentQuery.isPending ? <Text style={styles.meta}>Checking payment…</Text> : paymentQuery.isError ? <Pressable onPress={() => void paymentQuery.refetch()}><Text style={styles.retry}>Retry payment status</Text></Pressable> : <Text style={styles.meta}>Status: {paymentQuery.data?.status ?? "Unknown"}</Text> : <Text style={styles.meta}>Start or select a payment to reconcile its server-confirmed status.</Text>}
          </View>
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Recent payments</Text>
            {(paymentsQuery.data ?? []).length ? (paymentsQuery.data ?? []).slice(0, 10).map((payment) => <Pressable key={payment.id} accessibilityRole="button" onPress={() => setSelectedCheckoutId(payment.checkoutId)} style={styles.paymentRow}><View style={styles.paymentCopy}><Text style={styles.paymentTitle}>{payment.plan} · {payment.status}</Text><Text style={styles.meta}>{payment.currency} {payment.amountMinor} · {new Date(payment.createdAt).toLocaleString()}</Text></View><Text style={styles.retry}>Check ›</Text></Pressable>) : <Text style={styles.meta}>No payments yet.</Text>}
          </View>
        </>
      ) : null}
    </ScrollView>
  );
}

function PlanChoice({ title, detail, pending, onPress }: { title: string; detail: string; pending: boolean; onPress: () => void }) {
  return (
    <View style={styles.planChoice}>
      <View style={styles.planCopy}>
        <Text style={styles.planChoiceTitle}>{title}</Text>
        <Text style={styles.meta}>{detail}</Text>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ disabled: pending, busy: pending }}
        disabled={pending}
        onPress={onPress}
        style={styles.primaryButton}
      >
        <Text style={styles.primaryButtonText}>{pending ? "Starting…" : "Choose"}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { width: "100%", maxWidth: 650, alignSelf: "center", paddingHorizontal: spacing.lg, paddingTop: spacing.lg, paddingBottom: 40, gap: spacing.lg },
  kicker: { color: colors.greenDark, fontSize: 9, fontWeight: "800", letterSpacing: 1.1 },
  title: { color: colors.ink, fontSize: 27, lineHeight: 33, fontWeight: "700" },
  subtitle: { color: colors.muted, fontSize: 14, lineHeight: 20 },
  detailTitle: { color: colors.ink, fontSize: 16, fontWeight: "800" },
  sectionTitle: { color: colors.ink, fontSize: 18, fontWeight: "800" },
  planName: { color: colors.greenDark, fontSize: 22, fontWeight: "800" },
  planChoiceTitle: { color: colors.ink, fontSize: 15, fontWeight: "700" },
  meta: { color: colors.muted, fontSize: 12, lineHeight: 18 },
  currentPlan: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: spacing.md, paddingVertical: spacing.md, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
  currentPlanCopy: { gap: spacing.xs },
  status: { maxWidth: "55%", color: colors.muted, fontSize: 12, lineHeight: 18, textAlign: "right", textTransform: "capitalize" },
  section: { gap: spacing.md, paddingTop: spacing.lg },
  plans: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
  planChoice: { minHeight: controlSize.minimum, flexDirection: "row", alignItems: "center", gap: spacing.md, paddingVertical: spacing.md, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
  planCopy: { flex: 1, minWidth: 0, gap: spacing.xs },
  primaryButton: { minHeight: controlSize.minimum, minWidth: 84, backgroundColor: colors.green, borderRadius: radii.md, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, alignItems: "center", justifyContent: "center" },
  primaryButtonText: { color: colors.surface, fontSize: 13, fontWeight: "800", textAlign: "center" },
  paymentRow: { minHeight: controlSize.minimum, flexDirection: "row", alignItems: "center", gap: spacing.md, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line, paddingVertical: spacing.md },
  paymentCopy: { flex: 1, gap: 2 },
  paymentTitle: { color: colors.text, fontSize: 13, fontWeight: "800" },
  error: { color: colors.red, backgroundColor: colors.redWash, borderRadius: radii.md, padding: spacing.md, fontSize: 13, lineHeight: 18 },
  retry: { color: colors.greenDark, fontSize: 13, fontWeight: "800", paddingVertical: spacing.xs },
  state: { flex: 1, alignItems: "center", justifyContent: "center", gap: 9 },
});
