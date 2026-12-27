// Enlaces de solo lectura para pagos y operaciones Soroban de Stellar Testnet.
/** Recibe un hash de transacción. Devuelve dos vías independientes de consulta o un aviso. */
export function Verification({hash}:{hash:string}){
  // Un identificador de contrato o una URI de metadatos no es una transacción.
  if(!/^[0-9a-f]{64}$/i.test(hash)) return <p>Hash de transacción inválido.</p>;
  // Conservar el enlace externo completo para que el recibo impreso sea verificable.
  const explorer="https://stellar.expert/explorer/testnet/tx/"+hash.toLowerCase();
  // El servidor consulta RPC directamente sin depender de la indexación del explorador.
  return <p style={{overflowWrap:"anywhere"}}>
    {/* Usar una pestaña nueva para mantener intactos la sesión y el panel. */}
    <a target="_blank" rel="noreferrer" href={"/api/nft/transactions/"+hash.toLowerCase()}>Verificar en Stellar RPC · Testnet</a>
    {/* El explorador ofrece una segunda lectura si la operación ya salió del historial RPC. */}
    <br/><a target="_blank" rel="noreferrer" href={explorer}>{explorer}</a>
  </p>;
}
