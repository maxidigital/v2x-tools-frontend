# Roadmap

What we are working on and what comes after it. If a feature matters to you, press **I'm interested**, and leave your email if you want to hear when it ships. What has already shipped is in [What's new](./changelog).

## Now

### Private AI chat
Ask the AI about your messages without the AI provider seeing your data. Payloads and sensitive values (positions, station IDs, timestamps) are replaced by tokens before they reach the model, and put back when the answer comes to you. The AI still sees the structure of the message, so it can explain it and find what is wrong.

### Saved chats
Your conversations stay in your account: come back to them, rename or delete them, or choose not to save one.

## Next

### Choose your AI provider
Pick the model behind Ask by quality, price and where your data is processed, including providers hosted in the EU.

## Later

### Scenarios and PCAP
Build a sequence of messages, play it back and export it to PCAP. Import the messages of a PCAP capture.

### Full captured packets, OER and COER
Paste a whole packet (GeoNetworking, BTP, IEEE 1609.2 / ETSI TS 103 097 security header) and get the message inside. Includes the OER/COER encodings that the security headers use.

### Self-hosted (Docker, on-premise)
Run asn1click inside your own network, also air-gapped: the engine, the API and the web tools in one Docker image, with nothing sent outside. For companies whose data cannot leave their infrastructure.

### SAE J2735
BSM, MAP, SPaT, TIM and the other J2735 messages, next to the ETSI ones.

### Compare and batch
See what changed between two messages, and decode or convert many messages at once.

### 3GPP messages
RRC and NGAP: aligned PER (APER), X.691 fragmentation and the ASN.1 features that 3GPP specifications use.

### BER and DER
The Basic and Distinguished Encoding Rules, used by X.509 certificates, SNMP, LDAP and classic telecom protocols, next to UPER, APER and OER.
