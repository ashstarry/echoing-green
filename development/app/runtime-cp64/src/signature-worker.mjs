import {SIGNATURE_RATE,signatureScores,synthesizeScore} from './show-signatures.mjs';

for(const [show,score] of Object.entries(signatureScores)){
 if(!score.length)continue;
 const pcm=synthesizeScore(score,SIGNATURE_RATE);
 self.postMessage({show,pcm},[pcm.buffer]);
}
self.postMessage(null);
