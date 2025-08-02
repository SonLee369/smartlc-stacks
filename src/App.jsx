import React, { useState } from 'react';
import { useConnect } from '@stacks/connect-react';
import { StacksDevnet } from '@stacks/network';
import {
  principalCV,
  uintCV,
  bufferCV,
  callReadOnlyFunction,
  cvToValue,
  FungibleConditionCode,
  makeStandardSTXPostCondition,
  PostConditionMode,
} from '@stacks/transactions';
import './App.css';
import { userSession } from './main.jsx'; // Import the session from main.jsx


// --- CONFIGURATION ---
const contractAddress = 'ST1VEMG58P18F3DG2QRWFT7AFBBKPSDQYE9ACKHN3';
const contractName = 'letter-of-credits';
const network = new StacksDevnet();

function App() {
  const { doContractCall, doOpenAuth } = useConnect();

  // Use the imported userSession to check login state
  const isSignedIn = userSession.isUserSignedIn();
  const userData = isSignedIn ? userSession.loadUserData() : null;

  const [lcId, setLcId] = useState('');
  const [lcData, setLcData] = useState(null);
  const [txId, setTxId] = useState('');
  const [status, setStatus] = useState('');

  const [exporter, setExporter] = useState('');
  const [verifier, setVerifier] = useState('');
  const [amount, setAmount] = useState('');
  const [docHash, setDocHash] = useState('');

  const disconnectWallet = () => {
    userSession.signUserOut('/');
  };

  const getStatusString = (statusCV) => {
    if (!statusCV) return 'N/A';
    let statusVal = cvToValue(statusCV);
    if (typeof statusVal === 'bigint') {
      statusVal = Number(statusVal);
    }
    switch (statusVal) {
      case 0: return 'FUNDED';
      case 1: return 'DOCS SUBMITTED';
      case 2: return 'PAID';
      case 3: return 'CANCELLED';
      default: return 'Unknown';
    }
  };

  const handleGetLc = async (e) => {
    e.preventDefault();
    if (!lcId) return;
    setStatus('🔍 Fetching L/C data...');
    setLcData(null);

    try {
      const result = await callReadOnlyFunction({
        network,
        contractAddress,
        contractName,
        functionName: 'get-lc',
        functionArgs: [uintCV(lcId)],
        senderAddress: contractAddress,
      });
      const lcValue = cvToValue(result);
      if (lcValue) {
        setLcData(lcValue);
        setStatus('✅ L/C data loaded.');
      } else {
        setStatus(`❌ No L/C found with ID: ${lcId}`);
      }
    } catch (error) {
      console.error('Error fetching LC:', error);
      setStatus('Error fetching L/C. See console.');
    }
  };

  // --- TEMPORARY TEST FUNCTION ---
  const handleCreateLc = (e) => {
    e.preventDefault();
    setStatus('Running diagnostic test...');
    const stxAmount = parseInt(amount, 10);

    // For this test, we are completely removing the post-conditions
    // to see if the rest of the call is working.

    doContractCall({
      contractAddress,
      contractName,
      functionName: 'create-lc',
      functionArgs: [principalCV(exporter), principalCV(verifier), uintCV(stxAmount)],

      // We are telling the wallet there are NO post-conditions to check.
      postConditionMode: PostConditionMode.Allow,
      postConditions: [], // An empty array

      network,
      onFinish: (data) => {
        setStatus(`✅ DIAGNOSTIC PASSED! Transaction submitted!`);
        setTxId(data.txId);
      },
      onCancel: () => {
        setStatus('❌ Transaction cancelled during diagnostic test.');
      },
    });
  };

  const handleSubmitDocs = (e) => {
    e.preventDefault();
    const cleanHash = docHash.startsWith('0x') ? docHash.substring(2) : docHash;
    doContractCall({
      contractAddress,
      contractName,
      functionName: 'submit-documents',
      functionArgs: [uintCV(lcId), bufferCV(Buffer.from(cleanHash, 'hex'))],
      network,
      onFinish: (data) => { setStatus(`✅ Docs submitted!`); setTxId(data.txId); },
      onCancel: () => { setStatus(' Transaction cancelled.'); },
    });
  };

  const handleVerifyAndRelease = () => doContractCall({
    contractAddress, contractName, functionName: 'verify-and-release-payment', functionArgs: [uintCV(lcId)], network,
    onFinish: (data) => { setStatus(`✅ Payment released!`); setTxId(data.txId); },
    onCancel: () => { setStatus(' Transaction cancelled.'); },
  });

  const handleCancelLc = () => doContractCall({
    contractAddress, contractName, functionName: 'cancel-lc', functionArgs: [uintCV(lcId)], network,
    onFinish: (data) => { setStatus(`✅ LC Cancelled!`); setTxId(data.txId); },
    onCancel: () => { setStatus(' Transaction cancelled.'); },
  });

  return (
    <div className="App">
      <header>
        <h1>SmartLC Platform</h1>
        {userData ? (
          <div className="auth-container">
            <span>{`${userData.profile.stxAddress.testnet.substring(0, 6)}...${userData.profile.stxAddress.testnet.substring(userData.profile.stxAddress.testnet.length - 4)}`}</span>
            <button className="btn-secondary" onClick={disconnectWallet}>Disconnect</button>
          </div>
        ) : (
          <button className="btn-primary" onClick={() => doOpenAuth()}>Connect Wallet</button>
        )}
      </header>

      {!userData ? (
        <p className="centered-text">Please connect your wallet to use the SmartLC platform.</p>
      ) : (
        <main className="container">
          <div className="card">
            <h2>Create New Letter of Credit</h2>
            <form onSubmit={handleCreateLc}>
              <label>Exporter Address</label>
              <input type="text" value={exporter} onChange={(e) => setExporter(e.target.value)} placeholder="ST... address" required />
              <label>Verifier Address</label>
              <input type="text" value={verifier} onChange={(e) => setVerifier(e.target.value)} placeholder="ST... address" required />
              <label>Amount (in micro-STX)</label>
              <input type="number" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="e.g., 1000000 for 1 STX" required />
              <button type="submit" className="btn-primary">Create & Fund LC</button>
            </form>
          </div>

          <div className="card">
            <h2>Interact with Existing LC</h2>
            <form onSubmit={handleGetLc} className="get-lc-form">
              <label>Letter of Credit ID</label>
              <input type="number" value={lcId} onChange={(e) => setLcId(e.target.value)} placeholder="e.g., 1" required />
              <button type="submit" className="btn-secondary">Fetch LC Data</button>
            </form>

            {lcData && (
              <div className="lc-details">
                <h3>Details for LC #{lcId}</h3>
                <pre>
                  <strong>Status: {getStatusString(lcData.status)}</strong><br />
                  Amount: {cvToValue(lcData.amount).toString()} µSTX<br />
                  Importer: {cvToValue(lcData.importer)}<br />
                  Exporter: {cvToValue(lcData.exporter)}<br />
                  Verifier: {cvToValue(lcData.verifier)}<br />
                  Docs Hash: {lcData['documents-hash'].value ? `0x${Buffer.from(cvToValue(lcData['documents-hash'])).toString('hex')}` : 'None'}
                </pre>

                <div className="actions">
                  {lcData.status.value === BigInt(0) && userData.profile.stxAddress.testnet === cvToValue(lcData.exporter) && (
                    <form onSubmit={handleSubmitDocs} className="action-form">
                      <h4>Action: Submit Documents</h4>
                      <input type="text" value={docHash} onChange={e => setDocHash(e.target.value)} placeholder="0x... Document SHA256 Hash" required />
                      <button type="submit" className="btn-primary">Submit Document Hash</button>
                    </form>
                  )}
                  {lcData.status.value === BigInt(1) && userData.profile.stxAddress.testnet === cvToValue(lcData.verifier) && (
                    <div className="action-form">
                      <h4>Action: Verify & Release Payment</h4>
                      <button onClick={handleVerifyAndRelease} className="btn-primary">Release Funds to Exporter</button>
                    </div>
                  )}
                  {lcData.status.value === BigInt(0) && userData.profile.stxAddress.testnet === cvToValue(lcData.importer) && (
                    <div className="action-form">
                      <h4>Action: Cancel LC</h4>
                      <button onClick={handleCancelLc} className="btn-secondary">Cancel and Reclaim Funds</button>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </main>
      )}

      {status && <div className="status-bar">{status}</div>}
      {txId && (
        <div className="tx-link">
          <a href={`http://localhost:8000/txid/${txId}?chain=testnet`} target="_blank" rel="noopener noreferrer">
            View Transaction on Explorer
          </a>
        </div>
      )}
    </div>
  );
}

export default App;