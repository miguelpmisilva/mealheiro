import { useMemo } from 'react';
import { mesesComMovimentos, ultimoMesCompleto } from '../resumos/calculos';
import { useDados } from './dados';
import { mudarEstado, TODOS, useEstado } from './estado';

/** Mês e conta escolhidos, partilhados por todos os ecrãs. Por defeito: o último mês completo. */
export function usePeriodo() {
  const d = useDados();
  const estado = useEstado();
  const meses = useMemo(() => mesesComMovimentos(d.movimentos), [d.movimentos]);
  const padrao = useMemo(
    () => (meses.length ? ultimoMesCompleto(d.movimentos, d.contas.map((c) => c.id!)) : TODOS),
    [meses, d.movimentos, d.contas],
  );
  const escolha = estado.mes && (estado.mes === TODOS || meses.includes(estado.mes)) ? estado.mes : padrao;
  return {
    meses,
    escolha,
    /** '' quando são todos os meses */
    mes: escolha === TODOS ? '' : escolha,
    todos: escolha === TODOS,
    setEscolha: (mes: string) => mudarEstado({ mes }),
    contaId: estado.contaId,
    setContaId: (contaId?: number) => mudarEstado({ contaId }),
  };
}
