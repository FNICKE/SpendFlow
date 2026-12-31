import React, { useState } from "react";
import { Alert, Pressable, ScrollView, Text, View } from "react-native";
import { Pencil, Plus, Tags, Trash2 } from "lucide-react-native";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/providers/auth-provider";
import { CATEGORY_COLORS, CATEGORY_ICONS } from "@/constants/spendflow";
import type { Category, TransactionType } from "@/types";
import { FONT, RADII } from "@/constants/theme";
import {
  Button,
  Card,
  CenteredColumn,
  EmptyState,
  InputField,
  ModalSheet,
  SegmentedToggle,
} from "@/components/primitives";
import { CategoryIcon } from "@/components/category-icon";

export default function CategoriesScreen() {
  const { user, categories, colors, refreshData } = useAuth();
  const [tab, setTab] = useState<TransactionType>("expense");
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Category | null>(null);
  const [name, setName] = useState("");
  const [color, setColor] = useState(CATEGORY_COLORS[0]);
  const [icon, setIcon] = useState<string>("tag");
  const [saving, setSaving] = useState(false);

  const visible = categories.filter((c) => c.type === tab);

  const openCreate = () => {
    setEditing(null);
    setName("");
    setColor(CATEGORY_COLORS[0]);
    setIcon("tag");
    setModalOpen(true);
  };

  const openEdit = (cat: Category) => {
    setEditing(cat);
    setName(cat.name);
    setColor(cat.color);
    setIcon(cat.icon);
    setModalOpen(true);
  };

  const handleSave = async () => {
    if (!user || !name.trim()) {
      Alert.alert("Name required", "Enter a category name.");
      return;
    }
    setSaving(true);
    try {
      const payload = {
        name: name.trim(),
        type: editing?.type ?? tab,
        color,
        icon,
      };
      const { error } = editing
        ? await supabase
            .from("categories")
            .update(payload)
            .eq("id", editing.id)
            .eq("user_id", user.id)
        : await supabase
            .from("categories")
            .insert({ ...payload, user_id: user.id });
      if (error) {
        Alert.alert("Error", error.message);
        return;
      }
      setModalOpen(false);
      await refreshData();
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = (cat: Category) => {
    Alert.alert("Delete category?", `Delete "${cat.name}"?`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: () => {
          void (async () => {
            if (!user) return;
            await supabase
              .from("categories")
              .delete()
              .eq("id", cat.id)
              .eq("user_id", user.id);
            await refreshData();
          })();
        },
      },
    ]);
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ padding: 16, paddingBottom: 40 }}
      >
        <CenteredColumn style={{ gap: 12 }}>
        <SegmentedToggle
          options={[
            { value: "expense", label: "Expense" },
            { value: "income", label: "Income" },
          ]}
          value={tab}
          onChange={setTab}
        />

        <Button
          title={`Add ${tab} category`}
          icon={<Plus size={16} color="#ffffff" />}
          onPress={openCreate}
        />

        {visible.length === 0 ? (
          <EmptyState
            icon={<Tags size={22} color={colors.primarySoftFg} />}
            title="No categories yet"
            description="Create a custom category with your own color and icon."
          />
        ) : (
          visible.map((cat) => (
            <Card
              key={cat.id}
              style={{
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
                padding: 14,
              }}
            >
              <View
                style={{ flexDirection: "row", alignItems: "center", gap: 12 }}
              >
                <View
                  style={{
                    width: 40,
                    height: 40,
                    borderRadius: RADII.md,
                    backgroundColor: cat.color,
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <CategoryIcon name={cat.icon} size={18} />
                </View>
                <Text
                  style={{
                    fontFamily: FONT.semibold,
                    fontSize: 15,
                    letterSpacing: -0.15,
                    color: colors.foreground,
                  }}
                >
                  {cat.name}
                </Text>
              </View>
              <View style={{ flexDirection: "row", gap: 12 }}>
                <Pressable onPress={() => openEdit(cat)} hitSlop={8}>
                  <Pencil size={16} color={colors.mutedForeground} />
                </Pressable>
                <Pressable onPress={() => handleDelete(cat)} hitSlop={8}>
                  <Trash2 size={16} color={colors.expense} />
                </Pressable>
              </View>
            </Card>
          ))
        )}
        </CenteredColumn>
      </ScrollView>

      <ModalSheet
        visible={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? "Edit category" : "Add category"}
      >
        <InputField
          label="Category name"
          value={name}
          onChangeText={setName}
          maxLength={40}
          placeholder="e.g., Fitness"
        />

        <View style={{ gap: 6 }}>
          <Text
            style={{
              fontFamily: FONT.semibold,
              fontSize: 12.5,
              color: colors.foreground,
            }}
          >
            Color
          </Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
            {CATEGORY_COLORS.map((hex) => (
              <Pressable
                key={hex}
                onPress={() => setColor(hex)}
                style={{
                  width: 30,
                  height: 30,
                  borderRadius: 15,
                  backgroundColor: hex,
                  borderWidth: color === hex ? 3 : 0,
                  borderColor: colors.foreground,
                }}
              />
            ))}
          </View>
        </View>

        <View style={{ gap: 6 }}>
          <Text
            style={{
              fontFamily: FONT.semibold,
              fontSize: 12.5,
              color: colors.foreground,
            }}
          >
            Icon
          </Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {CATEGORY_ICONS.map((iconName) => {
              const active = icon === iconName;
              return (
                <Pressable
                  key={iconName}
                  onPress={() => setIcon(iconName)}
                  style={{
                    width: 40,
                    height: 40,
                    borderRadius: RADII.md,
                    backgroundColor: active ? color : colors.muted,
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <CategoryIcon
                    name={iconName}
                    size={18}
                    color={active ? "#ffffff" : colors.foreground}
                  />
                </Pressable>
              );
            })}
          </View>
        </View>

        <View style={{ flexDirection: "row", gap: 10 }}>
          <Button
            title="Cancel"
            variant="outline"
            style={{ flex: 1 }}
            onPress={() => setModalOpen(false)}
          />
          <Button
            title="Save"
            loading={saving}
            style={{ flex: 1 }}
            onPress={() => void handleSave()}
          />
        </View>
      </ModalSheet>
    </View>
  );
}
