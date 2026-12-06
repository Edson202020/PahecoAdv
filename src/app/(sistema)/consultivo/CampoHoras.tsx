"use client";

import { useEffect, useState } from "react";

/** Campo de horas com cronômetro. O cronômetro sobrevive a recarregar a página (fica no navegador). */
export function CampoHoras({ chave }: { chave: string }) {
  const id = `cronometro-${chave}`;
  const [horas, setHoras] = useState("");
  const [inicio, setInicio] = useState<number | null>(null);
  const [agora, setAgora] = useState(Date.now());

  useEffect(() => {
    const salvo = Number(localStorage.getItem(id));
    if (salvo) setInicio(salvo);
  }, [id]);
  useEffect(() => {
    if (!inicio) return;
    const t = setInterval(() => setAgora(Date.now()), 1000);
    return () => clearInterval(t);
  }, [inicio]);

  const decorrido = inicio ? Math.max(0, Math.floor((agora - inicio) / 1000)) : 0;
  const hms = [Math.floor(decorrido / 3600), Math.floor((decorrido % 3600) / 60), decorrido % 60].map((n) => String(n).padStart(2, "0")).join(":");

  function alternar() {
    if (inicio) {
      const min = Math.max(1, Math.round(decorrido / 60));
      setHoras(`${Math.floor(min / 60)}:${String(min % 60).padStart(2, "0")}`);
      localStorage.removeItem(id);
      setInicio(null);
    } else {
      const t = Date.now();
      localStorage.setItem(id, String(t));
      setInicio(t);
      setAgora(t);
    }
  }

  return (
    <div className="flex gap-2">
      <input id="horas" name="horas" value={horas} onChange={(e) => setHoras(e.target.value)} placeholder="1:30" required className="campo w-24" />
      <button type="button" onClick={alternar} className="botao-secundario whitespace-nowrap px-2 text-xs">
        {inicio ? `Parar ${hms}` : "Cronômetro"}
      </button>
    </div>
  );
}
