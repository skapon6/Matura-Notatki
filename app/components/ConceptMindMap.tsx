"use client";

import React, { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import { playSound } from "../lib/sounds";

interface MindMapNode {
  id: string;
  label: string;
  icon: string;
  description: string;
  sub_concepts: { term: string; definition: string }[];
}

export function ConceptMindMap({ 
  currentTheme, 
  triggerNotification 
}: { 
  currentTheme: any; 
  triggerNotification: (msg: string, type?: "success" | "error" | "info") => void;
}) {
  const [nodes, setNodes] = useState<MindMapNode[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<"epoka" | "motyw" | "archetypy" | "teoria">("epoka");
  const [selectedNode, setSelectedNode] = useState<MindMapNode | null>(null);

  useEffect(() => {
    async function fetchNodes() {
      setLoading(true);
      const { data, error } = await supabase.from("mind_map_nodes").select("*");
      
      if (error) {
        triggerNotification("Błąd pobierania bazy wiedzy.", "error");
      } else if (data) {
        setNodes(data);
        // Automatycznie wybierz pierwszy element z domyślnej zakładki
        const initialNode = data.find(n => n.id.startsWith("epoka"));
        if (initialNode) setSelectedNode(initialNode);
      }
      setLoading(false);
    }
    fetchNodes();
  }, []);

  // Grupowanie węzłów na podstawie prefiksu ID, który dodaliśmy w SQL
  const filteredNodes = nodes.filter(node => {
    if (activeTab === "epoka") return node.id.startsWith("epoka");
    if (activeTab === "motyw") return node.id.startsWith("motyw");
    if (activeTab === "archetypy") return node.id.startsWith("archetypy") || node.id.startsWith("konteksty");
    if (activeTab === "teoria") return node.id.startsWith("teoria");
    return true;
  });

  const handleTabChange = (tab: "epoka" | "motyw" | "archetypy" | "teoria") => {
    playSound("click");
    setActiveTab(tab);
    // Po zmianie zakładki wybierz pierwszy element z nowej listy
    const firstNode = nodes.find(n => {
      if (tab === "archetypy") return n.id.startsWith("archetypy") || n.id.startsWith("konteksty");
      return n.id.startsWith(tab);
    });
    setSelectedNode(firstNode || null);
  };

  const handleNodeSelect = (node: MindMapNode) => {
    playSound("click");
    setSelectedNode(node);
  };

  if (loading) {
    return (
      <div className="cozy-card w-full p-8 rounded-[22px] flex justify-center items-center h-64">
        <span className="text-[var(--text-muted)] font-serif italic text-base">
          Układanie notatek...
        </span>
      </div>
    );
  }

  return (
    <div className="flex flex-col lg:flex-row gap-6 w-full">
      {/* LEWA KOLUMNA: Nawigacja i Grid */}
      <div className="flex-1 flex flex-col gap-5 min-w-0">
        <div>
          <h1 className="text-2xl sm:text-3xl font-serif font-medium text-[var(--text)] mb-1">
            Baza Motywów i Kontekstów
          </h1>
          <p className="text-[14px] text-[var(--text-muted)] leading-[1.65]">
            Wybierz kategorię, aby odkryć najważniejsze zagadnienia maturalne.
          </p>
        </div>

        {/* Zakładki */}
        <div className="filter-pill-group gap-2 pb-3 border-b border-[var(--border)]/50">
          {[
            { id: "epoka", label: "Epoki" },
            { id: "motyw", label: "Główne motywy" },
            { id: "archetypy", label: "Konteksty i typy" },
            { id: "teoria", label: "Teoria literatury" },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => handleTabChange(tab.id as any)}
              className={`px-4 py-1.5 rounded-full text-[13px] font-medium transition-all duration-200 active:scale-[0.98] cursor-pointer ${
                activeTab === tab.id
                  ? "bg-[var(--accent)] text-[var(--bg)] font-semibold shadow-[var(--shadow-pill-active)]"
                  : "bg-[var(--surface-2)]/70 text-[var(--text-muted)] hover:bg-[var(--surface-2)] hover:text-[var(--text)]"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Kafelki */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 max-h-[620px] overflow-y-auto scroll-region pr-1">
          {filteredNodes.map((node) => {
            const isSelected = selectedNode?.id === node.id;
            return (
              <button
                key={node.id}
                onClick={() => handleNodeSelect(node)}
                className={`flex flex-col items-start text-left p-5 rounded-[18px] border transition-all duration-200 cursor-pointer ${
                  isSelected
                    ? "cozy-note-card border-l-[3px] border-l-[var(--accent)] ring-1 ring-[var(--accent)]/40"
                    : "cozy-note-card"
                }`}
              >
                <div className="flex items-center gap-2.5 mb-2">
                  {node.icon && <span className="text-lg opacity-85" aria-hidden="true">{node.icon}</span>}
                  <h3 className={`font-serif font-medium text-base ${isSelected ? "text-[var(--accent)]" : "text-[var(--text)]"}`}>
                    {node.label}
                  </h3>
                </div>
                <p className="text-[13px] text-[var(--text-muted)] line-clamp-2 leading-[1.65]">
                  {node.description}
                </p>
              </button>
            );
          })}
        </div>
      </div>

      {/* PRAWA KOLUMNA: Szczegóły wybranego kafelka */}
      <div className="w-full lg:w-[44%] xl:w-[40%] flex flex-col">
        {selectedNode ? (
          <div className="cozy-card p-6 sm:p-7 rounded-[24px] sticky top-24">
            <div className="flex items-center gap-3.5 mb-4 pb-4 border-b border-[var(--border)]/60">
              {selectedNode.icon && (
                <div className="text-2xl bg-[var(--surface-2)] p-3 rounded-[16px] border border-[var(--border)]/60 shrink-0" aria-hidden="true">
                  {selectedNode.icon}
                </div>
              )}
              <div>
                <h2 className="text-xl font-serif font-medium text-[var(--accent)]">
                  {selectedNode.label}
                </h2>
                <span className="text-[13px] text-[var(--text-muted)]">
                  Podgląd zagadnienia
                </span>
              </div>
            </div>

            <p className="text-[14px] text-[var(--text)] mb-5 leading-[1.7] italic font-serif">
              {selectedNode.description}
            </p>

            <div className="space-y-3.5 max-h-[460px] overflow-y-auto scroll-region pr-1">
              {selectedNode.sub_concepts?.map((concept, idx) => (
                <div
                  key={idx}
                  className="bg-[var(--surface-2)] border border-[var(--border)]/60 p-4 rounded-[16px] hover:border-[var(--accent)]/35 transition-colors"
                >
                  <h4 className="text-[var(--accent)] font-serif font-medium mb-1 text-[15px]">
                    {concept.term}
                  </h4>
                  <p className="text-[13px] text-[var(--text-muted)] leading-[1.65]">
                    {concept.definition}
                  </p>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="cozy-card h-full min-h-[300px] flex flex-col items-center justify-center p-8 rounded-[24px] border-dashed">
            <p className="font-hand text-2xl text-[var(--text)] text-center">
              Wybierz temat z listy po lewej stronie, aby rozwinąć szczegóły.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}