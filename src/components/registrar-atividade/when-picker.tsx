"use client";

import { useState } from "react";
import { Calendar } from "lucide-react";
import { ajustarParaOFuturo } from "@/lib/data-futura";

export function WhenPicker({
  value,
  onChange,
}: {
  value: string | null;
  onChange: (v: string) => void;
}) {
  const [ajustada, setAjustada] = useState<string | null>(null);
  const agora = new Date();
  const hojeLocal = `${agora.getFullYear()}-${String(agora.getMonth() + 1).padStart(2, "0")}-${String(agora.getDate()).padStart(2, "0")}`;
  const dataParaInput = value?.match(/^\d{4}-\d{2}-\d{2}$/)
    ? value
    : value?.match(/^(\d{2})\/(\d{2})\/(\d{4})$/)
      ? `${value.slice(6, 10)}-${value.slice(3, 5)}-${value.slice(0, 2)}`
      : "";

  return (
    <div>
      <label
        htmlFor="proximo-contato-data"
        className="aura-label flex items-center gap-2"
      >
        <Calendar size={15} className="text-aura-petrol-600" />
        Data do próximo contato
      </label>
      <input
        id="proximo-contato-data"
        type="date"
        value={dataParaInput}
        min={hojeLocal}
        required
        onChange={(event) => {
          setAjustada(null);
          onChange(event.target.value);
        }}
        // Só ao sair do campo: enquanto digita o ano ("2", "20"…) a data
        // passa por valores no passado que não são o que a pessoa quer.
        onBlur={(event) => {
          const v = event.target.value;
          const certo = ajustarParaOFuturo(v, hojeLocal);
          if (v && certo !== v) {
            onChange(certo);
            setAjustada(`${certo.slice(8, 10)}/${certo.slice(5, 7)}/${certo.slice(0, 4)}`);
          }
        }}
        className="aura-input"
      />
      {ajustada && (
        <p className="mt-1 text-xs font-medium text-aura-petrol-600">
          A data estava no passado: ajustei para {ajustada}.
        </p>
      )}
      <p className="mt-1 text-xs text-aura-graphite-soft">
        A data será registrada no CRM e aparecerá na sua agenda.
      </p>
    </div>
  );
}
