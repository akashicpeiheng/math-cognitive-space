import { parentPort, workerData } from 'node:worker_threads';
import { stepStudy, workRemaining } from '../shared/research-run.mjs';
import { verifyResearchProof } from './research-verifier.mjs';

let { state, repoRoot } = workerData;
const verify = async trial => {
  if (trial.step==='logic' && trial.proof?.bundle && trial.seed.problem) {
    trial.receipt=await verifyResearchProof(trial.seed.problem,trial.proof.bundle,repoRoot);
  }
};
// One acknowledgement per atomic checkpoint. A crash before acknowledgement
// leaves exactly the last committed prefix and its remaining frontier.
parentPort.on('message',async () => {
  const pending=state.history.find(trial=>trial.step==='logic' && trial.proof?.bundle && !trial.receipt);
  if (pending) {
    await verify(pending);
    parentPort.postMessage({trial:pending});
  } else if (workRemaining(state)) {
    state=stepStudy(state);
    const trial=state.history.at(-1);
    await verify(trial);
    const {history,...head}=state;
    parentPort.postMessage({trial,head});
  } else {
    parentPort.postMessage({done:true});
  }
});
