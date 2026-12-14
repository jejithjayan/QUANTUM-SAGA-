"""Explanation, Natural Conversation, and Personalized Knowledge Agent."""

import random
import re
from typing import Any, Dict, List, Optional

from services.llm_service import LLMService
from services.training_service import find_relevant_training_examples, get_persona

KNOWLEDGE_BASE: Dict[str, str] = {
    "vqe": (
        "**Variational Quantum Eigensolver (VQE)** finds the ground-state energy of a molecule using a hybrid quantum-classical loop:\n\n"
        "1. Map the molecular Hamiltonian onto qubit Pauli operators ($H = \\sum c_i P_i$).\n"
        "2. Prepare a trial wavefunction $|\\psi(\\theta)\\rangle$ on a parameterized circuit.\n"
        "3. Measure $\\langle \\psi(\\theta) | H | \\psi(\\theta) \\rangle$ and let a classical optimizer tune $\\theta$ to minimize energy.\n\n"
        "If you'd like to try it live, just say *\"Simulate H2 with VQE\"*."
    ),
    "qaoa": (
        "**QAOA** solves optimization problems (like Max-Cut or scheduling) by alternating a cost layer $e^{-i\\gamma H_C}$ "
        "and a mixer layer $e^{-i\\beta \\sum X_i}$, tuning $(\\gamma, \\beta)$ so high-value bitstrings show up most often."
    ),
    "bell": (
        "A **Bell state** like $|\\Phi^+\\rangle = \\frac{|00\\rangle + |11\\rangle}{\\sqrt{2}}$ is two maximally entangled qubits—"
        "built with just a Hadamard gate on qubit 0 followed by a CNOT to qubit 1. Measure one and you instantly know the other."
    ),
    "vqc": (
        "A **Variational Quantum Classifier (VQC)** encodes your data into qubit rotations, runs trainable entangling layers, "
        "and optimizes weights via gradient descent (PennyLane + PyTorch) to separate classes."
    ),
    "superposition": (
        "**Superposition** means a qubit isn't stuck at just 0 or 1—it can be in a weighted blend $\\alpha|0\\rangle + \\beta|1\\rangle$ "
        "until you measure it, where $|\\alpha|^2$ and $|\\beta|^2$ give the probabilities of 0 and 1."
    ),
    "entanglement": (
        "**Entanglement** links qubits together so their states depend on each other no matter how far apart they are—"
        "measuring one immediately pins down what the other will be."
    ),
    "qubit": (
        "A **qubit** is the quantum version of a bit. Instead of only 0 or 1, it lives on the Bloch sphere as "
        "$|\\psi\\rangle = \\cos(\\theta/2)|0\\rangle + e^{i\\phi}\\sin(\\theta/2)|1\\rangle$."
    ),
    "grover": (
        "**Grover's algorithm** speeds up searching an unsorted space of $N$ items from $O(N)$ down to $O(\\sqrt{N})$ "
        "by flipping the target's phase and amplifying its amplitude."
    ),
    "shor": (
        "**Shor's algorithm** factors large integers exponentially faster than known classical algorithms by using the Quantum Fourier Transform to find periods."
    ),
    "python": (
        "Python is awesome for both AI/ML and quantum work—`PyTorch` and `scikit-learn` on the classical side, and `Qiskit` or `PennyLane` for circuits. "
        "Want help writing or debugging something in Python?"
    ),
    "neural network": (
        "A neural network stacks layers of weighted linear transforms + non-linear activations and learns by adjusting weights via backpropagation. "
        "We can also benchmark a classical MLP against a quantum classifier right here if you want!"
    ),
    "machine learning": (
        "Machine learning is all about letting models learn patterns directly from data instead of hardcoding rules. "
        "You can test both classical ML and Quantum VQC side-by-side in the Quantum ML studio."
    ),
}

JOKES = [
    "Why did Schrödinger's cat fail the driving test? Because it simultaneously stopped and didn't stop at the red light.",
    "Why do quantum programmers hate debugging? Every time they observe a variable, it collapses to something else!",
    "A photon checks into a hotel. The clerk asks, 'Any luggage?' The photon says, 'No, I'm traveling light.'",
]

FUN_FACTS = [
    "Just 50 entangled qubits have $2^{50}$ state amplitudes—it would take over 16 petabytes of classical RAM just to write the state down.",
    "Helium hydride ($\\text{HeH}^+$) was the very first molecule to ever form in the early universe—and you can simulate it in our Molecular VQE tab.",
    "Honey never spoils—archaeologists have found 3,000-year-old pots of honey in Egyptian tombs that are still completely edible.",
]


class ExplanationAgent:
    """Generates warm, natural conversation, personalized learned replies, and scientific explanations."""

    def __init__(self, llm_service: Optional[LLMService] = None) -> None:
        self.llm = llm_service or LLMService()

    async def explain_execution(
        self,
        intent: str,
        user_prompt: str,
        payload: Dict[str, Any],
        preferred_provider: Optional[str] = None,
    ) -> str:
        """Produce clear explanation grounded in actual computed outputs."""
        results = payload.get("results") or {}

        if intent == "QUANTUM_CIRCUIT":
            counts = results.get("counts", {})
            shots = results.get("shots", 1024)
            top_states = ", ".join(f"|{k}>: {v} ({round(v / shots * 100, 1)}%)" for k, v in list(counts.items())[:4])
            summary = (
                f"Executed **{payload.get('title', 'Quantum Circuit')}** on **Qiskit AerSimulator** "
                f"({results.get('num_qubits')} qubits, depth {results.get('circuit_depth')}, {shots} shots in {results.get('execution_time_ms')} ms).\n\n"
                f"**Observed Measurement Outcomes:** {top_states}.\n\n"
                "Each gate was applied sequentially from left to right; Hadamard gates establish superposition, "
                "CNOT/CZ gates introduce quantum entanglement, and final measurements project the statevector into classical bitstrings."
            )
        elif intent == "QUANTUM_ML":
            m = results.get("metrics", {})
            ds = results.get("dataset_info", {})
            cl = results.get("classical_comparison") or {}
            best_cl = cl.get("best_classical_model", "N/A")
            best_cl_acc = cl.get("best_classical_accuracy", 0.0)
            summary = (
                f"Trained a **PennyLane + PyTorch Variational Quantum Classifier (VQC)** on **{ds.get('source_label')}** "
                f"({ds.get('train_samples')} train / {ds.get('test_samples')} test samples, {results.get('model_config', {}).get('num_qubits')} qubits).\n\n"
                f"- **Quantum VQC Test Accuracy:** `{round(m.get('test_accuracy', 0) * 100, 2)}%` (F1: `{m.get('f1_score', 0)}`, Final Val Loss: `{m.get('final_val_loss')}`)\n"
                f"- **Best Classical Baseline ({best_cl}):** `{round(best_cl_acc * 100, 2)}%`\n\n"
                "Features were normalized into rotation angles $[0, \\pi]$ via `AngleEmbedding(RY)` and classified via `StronglyEntanglingLayers`."
            )
        elif intent == "QAOA_OPTIMIZATION":
            sol = results.get("solution", {})
            cl = results.get("classical_comparison", {})
            ptype = results.get("problem_type", "maxcut").upper()
            summary = (
                f"Executed **QAOA ({ptype})** on Qiskit AerSimulator with depth $p={results.get('qaoa_config', {}).get('reps')}$ "
                f"and `{results.get('qaoa_config', {}).get('optimizer')}` optimizer.\n\n"
                f"- **Most Probable Quantum Solution:** `{sol.get('most_probable_bitstring')}`\n"
                f"- **Approximation Ratio vs Exact Classical Solver:** `{sol.get('approximation_ratio')}`\n"
                f"- **Classical Baseline:** {cl.get('method')} -> Optimal `{cl.get('optimal_bitstring', cl.get('optimal_tour'))}`"
            )
        elif intent == "VQE_SIMULATION":
            en = results.get("energies", {})
            mol = results.get("molecule_info", {})
            chem_acc = "Yes (within 1.6 kcal/mol chemical accuracy)" if en.get("chemical_accuracy_achieved") else "Approaching convergence"
            summary = (
                f"Completed **VQE Molecular Simulation** for **{mol.get('name')}** at bond length `{results.get('bond_length')} Å`.\n\n"
                f"- **VQE Ground-State Energy:** `{en.get('vqe_energy_hartree')} Hartree`\n"
                f"- **Exact FCI Diagonalization:** `{en.get('exact_fci_energy_hartree')} Hartree`\n"
                f"- **Hartree-Fock Reference:** `{en.get('hartree_fock_energy_hartree')} Hartree`\n"
                f"- **Error vs Exact FCI:** `{en.get('error_kcal_mol')} kcal/mol` — {chem_acc}.\n\n"
                "Because the VQE ansatz captures electron correlation beyond mean-field Hartree-Fock, its energy drops below the Hartree-Fock limit toward exact FCI."
            )
        else:
            summary = payload.get("explanation") or "Done!"

        llm_resp = await self.llm.chat_completion(
            messages=[
                {
                    "role": "system",
                    "content": (
                        "You are Sage, a friendly quantum computing companion. "
                        "Given the verified simulation summary below, write a clear 2-paragraph explanation "
                        "referencing ONLY the exact numbers provided—never invent numbers."
                    ),
                },
                {"role": "user", "content": f"User asked: {user_prompt}\n\nVerified execution facts:\n{summary}"},
            ],
            preferred_provider=preferred_provider,
            temperature=0.3,
        )
        if llm_resp["live_llm"] and llm_resp["content"]:
            return llm_resp["content"]
        return summary

    def _extract_user_name(
        self,
        history: Optional[List[Dict[str, str]]],
        current_msg: str,
        persona: Dict[str, Any],
    ) -> Optional[str]:
        texts = [m.get("content", "") for m in (history or []) if m.get("role") == "user"] + [current_msg]
        for txt in reversed(texts):
            m = re.search(r"\b(?:my name is|i am|i'm|call me)\s+([A-Za-z][A-Za-z0-9_-]{1,20})\b", txt, flags=re.IGNORECASE)
            if m:
                candidate = m.group(1)
                if candidate.lower() not in {
                    "doing", "fine", "good", "great", "here", "trying", "learning",
                    "asking", "back", "tired", "bored", "happy", "sad", "hungry",
                    "stressed", "studying", "working", "okay", "ok",
                }:
                    return candidate.capitalize()
        nick = (persona.get("user_nickname") or "").strip()
        return nick if nick else None

    async def answer_general_question(
        self,
        message: str,
        preferred_provider: Optional[str] = None,
        history: Optional[List[Dict[str, str]]] = None,
        user_id: Optional[str] = None,
    ) -> Dict[str, Any]:
        """Handle natural conversation, user-trained knowledge, and conceptual Q&A."""
        persona = await get_persona(user_id)
        assistant_name = persona.get("assistant_name") or "Sage"
        user_name = self._extract_user_name(history, message, persona)
        matched_examples = await find_relevant_training_examples(message, user_id=user_id, top_k=3, min_score=0.40)

        tone_guide = {
            "casual": "Talk warmly, casually, and naturally like a close friend—keep normal replies short and human.",
            "study_buddy": "Be an encouraging, relatable study buddy—warm, clear, and supportive.",
            "concise": "Be friendly, direct, and concise.",
            "researcher": "Be friendly yet scientifically thorough.",
        }.get(persona.get("tone", "casual"), "Be warm, natural, and conversational.")

        sys_prompt = (
            f"You are {assistant_name}, a warm, natural conversational partner and companion. "
            f"{tone_guide} {persona.get('custom_instructions', '')}"
        )
        if user_name:
            sys_prompt += f" The user's name is {user_name}."

        llm_messages: List[Dict[str, str]] = [{"role": "system", "content": sys_prompt}]
        for ex, _score in matched_examples:
            llm_messages.append({"role": "user", "content": ex["user_prompt"]})
            llm_messages.append({"role": "assistant", "content": ex["ideal_response"]})

        if history:
            for item in history[-10:]:
                role = item.get("role")
                content = item.get("content")
                if role in {"user", "assistant"} and content:
                    llm_messages.append({"role": role, "content": str(content)[:1500]})
        llm_messages.append({"role": "user", "content": message})

        llm_resp = await self.llm.chat_completion(
            messages=llm_messages,
            preferred_provider=preferred_provider,
            temperature=0.65,
        )
        if llm_resp["live_llm"] and llm_resp["content"]:
            return {
                "content": llm_resp["content"],
                "assistant_name": assistant_name,
                "matched_training": len(matched_examples) > 0,
            }

        # 1. Check user-trained custom examples first (high-confidence match)
        if matched_examples:
            best_ex, score = matched_examples[0]
            if score >= 0.48:
                reply = best_ex["ideal_response"]
                if "{name}" in reply:
                    reply = reply.replace("{name}", user_name or "friend")
                return {
                    "content": reply,
                    "assistant_name": assistant_name,
                    "matched_training": True,
                    "training_score": score,
                }

        # 2. Natural, warm, human-like conversational engine
        low = message.lower().strip()
        comma_name = f" {user_name}" if user_name else ""

        # Name intro / recall
        if re.search(r"\b(my name is|call me)\s+[a-zA-Z]+", low) and user_name:
            return {
                "content": random.choice([
                    f"Nice to meet you, {user_name}! How's your day going?",
                    f"Hey {user_name}, good to officially meet you! What's on your mind today?",
                ]),
                "assistant_name": assistant_name,
                "matched_training": False,
            }

        if re.search(r"\bwhat is my name\b|\bwhat's my name\b|\bwho am i\b", low):
            reply = f"You're {user_name}!" if user_name else "You haven't told me your name yet—what should I call you?"
            return {"content": reply, "assistant_name": assistant_name, "matched_training": False}

        # Greetings
        if re.fullmatch(r"(hi+|he+y+|hello+|yo+|hiya|sup|greetings|namaste|good morning|good afternoon|good evening)[!.\s]*", low) or any(
            low.startswith(g) for g in ["hi ", "hey ", "hello ", "good morning", "good afternoon", "good evening"]
        ):
            return {
                "content": random.choice([
                    f"Hey{comma_name}! How's it going?",
                    f"Hey there{comma_name}! Good to see you—how's your day been?",
                    f"Hi{comma_name}! What's up?",
                ]),
                "assistant_name": assistant_name,
                "matched_training": False,
            }

        # How are you / wyd
        if any(k in low for k in ["how are you", "how r u", "hru", "how's it going", "how are things", "what's up", "whats up", "wyd", "what are you doing"]):
            return {
                "content": random.choice([
                    f"Doing pretty good{comma_name}! Just hanging out here with you. How are you feeling today?",
                    f"All good on my end{comma_name}! What are you up to right now?",
                    f"Pretty chill over here—just ready to talk, brainstorm, or work through stuff with you. How's your day going?",
                ]),
                "assistant_name": assistant_name,
                "matched_training": False,
            }

        # Identity
        if any(k in low for k in ["who are you", "what are you", "your name", "who r u"]):
            return {
                "content": (
                    f"I'm {assistant_name}! Think of me like your chill study buddy and companion—we can just talk about life, "
                    "work through math or code together, or mess around with quantum stuff whenever you want. "
                    "You can also teach me your own replies in the Train AI panel so I feel more tailored to you."
                ),
                "assistant_name": assistant_name,
                "matched_training": False,
            }

        # Capabilities / help
        if any(k in low for k in ["what can you do", "help me", "what do you do"]):
            return {
                "content": (
                    "Honestly, whatever you feel like doing—we can just have a normal chat, work through math equations or calculus step-by-step, "
                    "write or debug code, or run real quantum simulations. Plus, if you open **Train AI**, you can teach me new answers and shape how I talk!"
                ),
                "assistant_name": assistant_name,
                "matched_training": False,
            }

        # Emotions / everyday check-ins
        if any(k in low for k in ["tired", "exhausted", "sleepy", "burnout", "burned out", "drained"]):
            return {
                "content": random.choice([
                    f"Sounds like you've had a lot on your plate{comma_name}. Have you had a chance to take a breather or grab some water?",
                    f"Rough stretch, huh{comma_name}? Maybe step back for a quick 10-minute break—no rush on anything right now.",
                ]),
                "assistant_name": assistant_name,
                "matched_training": False,
            }

        if any(k in low for k in ["stressed", "anxious", "overwhelmed", "sad", "bad day", "rough day", "upset"]):
            return {
                "content": random.choice([
                    f"I hear you{comma_name}. Want to vent about what's going on, or take your mind off it for a bit?",
                    f"Sorry it's been a heavy day{comma_name}. Take it one step at a time—I'm right here if you want to talk it through.",
                ]),
                "assistant_name": assistant_name,
                "matched_training": False,
            }

        if any(k in low for k in ["bored", "nothing to do", "entertain me"]):
            return {
                "content": random.choice([
                    "We could play a quick trivia/riddle game, trade weird science facts, or build something fun—what sounds good?",
                    "Let's fix that! Want a random brain teaser, a quick joke, or should we build something cool together?",
                ]),
                "assistant_name": assistant_name,
                "matched_training": False,
            }

        if any(k in low for k in ["happy", "excited", "awesome", "amazing", "great day", "feeling good", "i'm good", "im good", "doing good", "doing great", "i am fine", "i'm fine"]):
            return {
                "content": random.choice([
                    f"Love to hear that{comma_name}! Anything fun happening today?",
                    f"Nice! Glad things are going well{comma_name}. What's got you in a good mood?",
                ]),
                "assistant_name": assistant_name,
                "matched_training": False,
            }

        if any(k in low for k in ["study", "studying", "exam", "test", "homework", "assignment", "college", "school", "project"]):
            return {
                "content": (
                    f"Nice, grinding through some work{comma_name}! What subject or project are you tackling? "
                    "Drop any question or problem here and we'll break it down together."
                ),
                "assistant_name": assistant_name,
                "matched_training": False,
            }

        if any(k in low for k in ["food", "hungry", "eat", "lunch", "dinner", "breakfast", "coffee", "tea", "snack"]):
            return {
                "content": random.choice([
                    "Ooh, food talk! What are you craving or having right now?",
                    "Always a good idea to refuel—coffee/tea or actual food?",
                ]),
                "assistant_name": assistant_name,
                "matched_training": False,
            }

        if any(k in low for k in ["music", "song", "movie", "show", "anime", "game", "gaming"]):
            return {
                "content": "Oh nice—what kind of stuff are you into lately? Always down to hear recommendations!",
                "assistant_name": assistant_name,
                "matched_training": False,
            }

        # Short conversational acknowledgments
        if re.fullmatch(r"(ok|okay|k|cool|nice|great|awesome|yeah|yep|yup|no|nope|nah|lol|haha|hehe|hm+|hmm+|oh|ohh|true|fair|got it)[!.\s]*", low):
            return {
                "content": random.choice([
                    "Cool—what do you want to get into next?",
                    "Gotcha! Anything else on your mind?",
                    "Haha, fair enough. Where should we go from here?",
                ]),
                "assistant_name": assistant_name,
                "matched_training": False,
            }

        # Gratitude / farewell
        if any(k in low for k in ["thank", "thx", "ty", "appreciate"]):
            return {
                "content": random.choice([
                    f"Anytime{comma_name}!",
                    f"Of course{comma_name}—happy to help!",
                ]),
                "assistant_name": assistant_name,
                "matched_training": False,
            }

        if re.fullmatch(r"(bye|goodbye|see ya|see you|good night|gn|cya)[!.\s]*", low):
            return {
                "content": random.choice([
                    f"Catch you later{comma_name}!",
                    f"See you around{comma_name}—take care!",
                ]),
                "assistant_name": assistant_name,
                "matched_training": False,
            }

        if "joke" in low:
            return {"content": random.choice(JOKES), "assistant_name": assistant_name, "matched_training": False}
        if "fun fact" in low or "fact" in low:
            return {"content": random.choice(FUN_FACTS), "assistant_name": assistant_name, "matched_training": False}

        # Domain / STEM Knowledge base lookup
        for key, text in KNOWLEDGE_BASE.items():
            if key in low:
                return {"content": text, "assistant_name": assistant_name, "matched_training": False}

        # Natural open-ended conversational reply (never stiff AI offline disclaimers)
        clean_topic = message.strip().rstrip("?.!")
        if len(clean_topic) > 90:
            clean_topic = clean_topic[:87] + "..."
        return {
            "content": random.choice([
                f"Interesting thought about \"{clean_topic}\"—what got you thinking about that?",
                f"I hear you on \"{clean_topic}\". Tell me a bit more, or if you want me to remember a specific reply for this, hit **Teach** below!",
                f"Gotcha{comma_name}! Want to dive deeper into \"{clean_topic}\", or switch gears to something else?",
            ]),
            "assistant_name": assistant_name,
            "matched_training": False,
        }
