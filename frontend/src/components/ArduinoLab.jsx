import React, { useEffect, useMemo, useRef, useState } from 'react'
import {
  Activity,
  AlertTriangle,
  Cable,
  CheckCircle2,
  Cpu,
  Download,
  Play,
  Plus,
  RotateCcw,
  Sparkles,
  Square,
  Trash2,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react'
import { api } from '../services/api'

// Strict QuantumSage palette (NO BLUE)
const WIRE_COLORS = ['#ff2d95', '#39ff14', '#ff6b00', '#ffff00', '#ff00ff', '#e4e4f4']

// Arduino Uno R3 SVG geometry (placed at x=230, y=155 inside 860x540 viewBox)
const UNO_X = 240
const UNO_Y = 160
const UNO_W = 360
const UNO_H = 225

// Exact pin coordinates relative to SVG canvas
const UNO_PINS = [
  // Top Digital Header (right-to-left like real Uno: D0 on right, D13/GND/AREF left)
  { id: 'SCL', label: 'SCL', x: UNO_X + 95, y: UNO_Y + 14, type: 'i2c' },
  { id: 'SDA', label: 'SDA', x: UNO_X + 111, y: UNO_Y + 14, type: 'i2c' },
  { id: 'AREF', label: 'AREF', x: UNO_X + 127, y: UNO_Y + 14, type: 'ref' },
  { id: 'GND_TOP', label: 'GND', x: UNO_X + 143, y: UNO_Y + 14, type: 'gnd' },
  { id: 'D13', label: '13', x: UNO_X + 159, y: UNO_Y + 14, type: 'digital' },
  { id: 'D12', label: '12', x: UNO_X + 175, y: UNO_Y + 14, type: 'digital' },
  { id: 'D11', label: '~11', x: UNO_X + 191, y: UNO_Y + 14, type: 'pwm' },
  { id: 'D10', label: '~10', x: UNO_X + 207, y: UNO_Y + 14, type: 'pwm' },
  { id: 'D9', label: '~9', x: UNO_X + 223, y: UNO_Y + 14, type: 'pwm' },
  { id: 'D8', label: '8', x: UNO_X + 239, y: UNO_Y + 14, type: 'digital' },
  { id: 'D7', label: '7', x: UNO_X + 259, y: UNO_Y + 14, type: 'digital' },
  { id: 'D6', label: '~6', x: UNO_X + 275, y: UNO_Y + 14, type: 'pwm' },
  { id: 'D5', label: '~5', x: UNO_X + 291, y: UNO_Y + 14, type: 'pwm' },
  { id: 'D4', label: '4', x: UNO_X + 307, y: UNO_Y + 14, type: 'digital' },
  { id: 'D3', label: '~3', x: UNO_X + 323, y: UNO_Y + 14, type: 'pwm' },
  { id: 'D2', label: '2', x: UNO_X + 339, y: UNO_Y + 14, type: 'digital' },
  { id: 'D1', label: 'TX1', x: UNO_X + 350, y: UNO_Y + 14, type: 'serial' },
  { id: 'D0', label: 'RX0', x: UNO_X + 350, y: UNO_Y + 30, type: 'serial' },

  // Bottom Power & Analog Header
  { id: 'RST', label: 'RST', x: UNO_X + 132, y: UNO_Y + UNO_H - 14, type: 'power' },
  { id: '3V3', label: '3.3V', x: UNO_X + 150, y: UNO_Y + UNO_H - 14, type: 'power' },
  { id: '5V', label: '5V', x: UNO_X + 168, y: UNO_Y + UNO_H - 14, type: 'power' },
  { id: 'GND1', label: 'GND', x: UNO_X + 186, y: UNO_Y + UNO_H - 14, type: 'gnd' },
  { id: 'GND2', label: 'GND', x: UNO_X + 204, y: UNO_Y + UNO_H - 14, type: 'gnd' },
  { id: 'VIN', label: 'VIN', x: UNO_X + 222, y: UNO_Y + UNO_H - 14, type: 'power' },
  { id: 'A0', label: 'A0', x: UNO_X + 252, y: UNO_Y + UNO_H - 14, type: 'analog' },
  { id: 'A1', label: 'A1', x: UNO_X + 270, y: UNO_Y + UNO_H - 14, type: 'analog' },
  { id: 'A2', label: 'A2', x: UNO_X + 288, y: UNO_Y + UNO_H - 14, type: 'analog' },
  { id: 'A3', label: 'A3', x: UNO_X + 306, y: UNO_Y + UNO_H - 14, type: 'analog' },
  { id: 'A4', label: 'A4', x: UNO_X + 324, y: UNO_Y + UNO_H - 14, type: 'analog' },
  { id: 'A5', label: 'A5', x: UNO_X + 342, y: UNO_Y + UNO_H - 14, type: 'analog' },
]

const UNO_PIN_MAP = Object.fromEntries(UNO_PINS.map((p) => [p.id, p]))

// Complete Catalog of Elements & Sensors
export const COMPONENT_CATALOG = [
  // Actuators & Displays
  {
    type: 'led',
    category: 'Output',
    name: 'Neon LED',
    color: '#ff2d95',
    width: 76,
    height: 68,
    pins: [
      { id: 'ANODE', label: '+ (Anode)', dx: 24, dy: 60, defaultUno: 'D13' },
      { id: 'CATHODE', label: '- (GND)', dx: 52, dy: 60, defaultUno: 'GND_TOP' },
    ],
  },
  {
    type: 'rgb_led',
    category: 'Output',
    name: 'RGB LED',
    color: '#ff00ff',
    width: 96,
    height: 70,
    pins: [
      { id: 'R', label: 'R', dx: 18, dy: 62, defaultUno: 'D9' },
      { id: 'GND', label: 'GND', dx: 40, dy: 62, defaultUno: 'GND_TOP' },
      { id: 'G', label: 'G', dx: 60, dy: 62, defaultUno: 'D10' },
      { id: 'Y', label: 'B/Y', dx: 80, dy: 62, defaultUno: 'D11' },
    ],
  },
  {
    type: 'buzzer',
    category: 'Output',
    name: 'Piezo Buzzer',
    color: '#ff6b00',
    width: 86,
    height: 70,
    pins: [
      { id: 'POS', label: '+ SIG', dx: 28, dy: 62, defaultUno: 'D8' },
      { id: 'NEG', label: '- GND', dx: 58, dy: 62, defaultUno: 'GND1' },
    ],
  },
  {
    type: 'servo',
    category: 'Output',
    name: 'SG90 Servo',
    color: '#ffff00',
    width: 102,
    height: 74,
    pins: [
      { id: 'SIG', label: 'PWM', dx: 22, dy: 66, defaultUno: 'D9' },
      { id: 'VCC', label: '5V', dx: 51, dy: 66, defaultUno: '5V' },
      { id: 'GND', label: 'GND', dx: 80, dy: 66, defaultUno: 'GND1' },
    ],
  },
  {
    type: 'lcd1602',
    category: 'Display',
    name: '16x2 I2C LCD',
    color: '#39ff14',
    width: 156,
    height: 82,
    pins: [
      { id: 'GND', label: 'GND', dx: 24, dy: 74, defaultUno: 'GND2' },
      { id: 'VCC', label: 'VCC', dx: 58, dy: 74, defaultUno: '5V' },
      { id: 'SDA', label: 'SDA', dx: 96, dy: 74, defaultUno: 'A4' },
      { id: 'SCL', label: 'SCL', dx: 132, dy: 74, defaultUno: 'A5' },
    ],
  },
  {
    type: 'relay',
    category: 'Output',
    name: '5V Relay',
    color: '#ff2d95',
    width: 96,
    height: 70,
    pins: [
      { id: 'IN', label: 'IN', dx: 20, dy: 62, defaultUno: 'D7' },
      { id: 'VCC', label: '5V', dx: 48, dy: 62, defaultUno: '5V' },
      { id: 'GND', label: 'GND', dx: 76, dy: 62, defaultUno: 'GND2' },
    ],
  },
  // Sensors & Inputs
  {
    type: 'ultrasonic',
    category: 'Sensor',
    name: 'HC-SR04 Ultrasonic',
    color: '#39ff14',
    width: 126,
    height: 74,
    defaultValue: 22,
    min: 2,
    max: 400,
    unit: 'cm',
    pins: [
      { id: 'VCC', label: 'VCC', dx: 20, dy: 66, defaultUno: '5V' },
      { id: 'TRIG', label: 'TRIG', dx: 48, dy: 66, defaultUno: 'D9' },
      { id: 'ECHO', label: 'ECHO', dx: 78, dy: 66, defaultUno: 'D10' },
      { id: 'GND', label: 'GND', dx: 106, dy: 66, defaultUno: 'GND1' },
    ],
  },
  {
    type: 'dht22',
    category: 'Sensor',
    name: 'DHT22 Temp/Hum',
    color: '#ff6b00',
    width: 110,
    height: 74,
    defaultValue: 28,
    min: -10,
    max: 60,
    unit: '°C',
    pins: [
      { id: 'VCC', label: 'VCC', dx: 24, dy: 66, defaultUno: '5V' },
      { id: 'DATA', label: 'DATA', dx: 55, dy: 66, defaultUno: 'D2' },
      { id: 'GND', label: 'GND', dx: 86, dy: 66, defaultUno: 'GND1' },
    ],
  },
  {
    type: 'ldr',
    category: 'Sensor',
    name: 'LDR Light Sensor',
    color: '#ffff00',
    width: 102,
    height: 70,
    defaultValue: 640,
    min: 0,
    max: 1023,
    unit: 'lux',
    pins: [
      { id: 'VCC', label: '5V', dx: 22, dy: 62, defaultUno: '5V' },
      { id: 'AO', label: 'AO', dx: 51, dy: 62, defaultUno: 'A0' },
      { id: 'GND', label: 'GND', dx: 80, dy: 62, defaultUno: 'GND1' },
    ],
  },
  {
    type: 'pir',
    category: 'Sensor',
    name: 'PIR Motion',
    color: '#ff2d95',
    width: 102,
    height: 72,
    defaultValue: 0,
    min: 0,
    max: 1,
    unit: 'bool',
    pins: [
      { id: 'VCC', label: 'VCC', dx: 22, dy: 64, defaultUno: '5V' },
      { id: 'OUT', label: 'OUT', dx: 51, dy: 64, defaultUno: 'D4' },
      { id: 'GND', label: 'GND', dx: 80, dy: 64, defaultUno: 'GND1' },
    ],
  },
  {
    type: 'pot',
    category: 'Input',
    name: 'Potentiometer',
    color: '#ff00ff',
    width: 96,
    height: 70,
    defaultValue: 512,
    min: 0,
    max: 1023,
    unit: 'raw',
    pins: [
      { id: 'VCC', label: '5V', dx: 20, dy: 62, defaultUno: '5V' },
      { id: 'SIG', label: 'SIG', dx: 48, dy: 62, defaultUno: 'A1' },
      { id: 'GND', label: 'GND', dx: 76, dy: 62, defaultUno: 'GND1' },
    ],
  },
  {
    type: 'button',
    category: 'Input',
    name: 'Push Button',
    color: '#39ff14',
    width: 84,
    height: 68,
    defaultValue: 0,
    min: 0,
    max: 1,
    unit: 'bool',
    pins: [
      { id: 'SIG', label: 'PIN', dx: 26, dy: 60, defaultUno: 'D3' },
      { id: 'GND', label: 'GND', dx: 58, dy: 60, defaultUno: 'GND_TOP' },
    ],
  },
  {
    type: 'mq2',
    category: 'Sensor',
    name: 'MQ-2 Gas Sensor',
    color: '#ff6b00',
    width: 108,
    height: 72,
    defaultValue: 180,
    min: 50,
    max: 1000,
    unit: 'ppm',
    pins: [
      { id: 'VCC', label: '5V', dx: 22, dy: 64, defaultUno: '5V' },
      { id: 'AO', label: 'A0', dx: 54, dy: 64, defaultUno: 'A2' },
      { id: 'GND', label: 'GND', dx: 86, dy: 64, defaultUno: 'GND2' },
    ],
  },
  {
    type: 'soil',
    category: 'Sensor',
    name: 'Soil Moisture',
    color: '#39ff14',
    width: 104,
    height: 72,
    defaultValue: 45,
    min: 0,
    max: 100,
    unit: '%',
    pins: [
      { id: 'VCC', label: 'VCC', dx: 22, dy: 64, defaultUno: '5V' },
      { id: 'AO', label: 'A0', dx: 52, dy: 64, defaultUno: 'A3' },
      { id: 'GND', label: 'GND', dx: 82, dy: 64, defaultUno: 'GND2' },
    ],
  },
  {
    type: 'ir',
    category: 'Sensor',
    name: 'IR Obstacle',
    color: '#ffff00',
    width: 102,
    height: 70,
    defaultValue: 0,
    min: 0,
    max: 1,
    unit: 'bool',
    pins: [
      { id: 'VCC', label: 'VCC', dx: 22, dy: 62, defaultUno: '5V' },
      { id: 'OUT', label: 'OUT', dx: 51, dy: 62, defaultUno: 'D5' },
      { id: 'GND', label: 'GND', dx: 80, dy: 62, defaultUno: 'GND_TOP' },
    ],
  },
  {
    type: 'resistor',
    category: 'Passive',
    name: '220Ω Resistor',
    color: '#ff6b00',
    width: 88,
    height: 56,
    pins: [
      { id: 'P1', label: 'T1', dx: 18, dy: 48, defaultUno: 'D12' },
      { id: 'P2', label: 'T2', dx: 70, dy: 48, defaultUno: 'GND_TOP' },
    ],
  },
]

const CATALOG_MAP = Object.fromEntries(COMPONENT_CATALOG.map((c) => [c.type, c]))

// Pre-wired starter projects
const ARDUINO_PROJECTS = [
  {
    id: 'ultrasonic_alarm',
    name: 'Ultrasonic Distance Alert',
    desc: 'HC-SR04 measures distance -> LCD displays cm -> Buzzer & LED trigger below 25 cm.',
    components: [
      { id: 'us1', type: 'ultrasonic', x: 50, y: 50, value: 18 },
      { id: 'lcd1', type: 'lcd1602', x: 640, y: 46, value: 0 },
      { id: 'led1', type: 'led', x: 650, y: 260, value: 0 },
      { id: 'buz1', type: 'buzzer', x: 650, y: 375, value: 0 },
    ],
    wires: [
      { id: 'w1', compId: 'us1', compPin: 'VCC', unoPin: '5V', color: '#ff2d95' },
      { id: 'w2', compId: 'us1', compPin: 'TRIG', unoPin: 'D9', color: '#ffff00' },
      { id: 'w3', compId: 'us1', compPin: 'ECHO', unoPin: 'D10', color: '#39ff14' },
      { id: 'w4', compId: 'us1', compPin: 'GND', unoPin: 'GND1', color: '#e4e4f4' },
      { id: 'w5', compId: 'lcd1', compPin: 'VCC', unoPin: '5V', color: '#ff2d95' },
      { id: 'w6', compId: 'lcd1', compPin: 'GND', unoPin: 'GND2', color: '#e4e4f4' },
      { id: 'w7', compId: 'lcd1', compPin: 'SDA', unoPin: 'A4', color: '#ff00ff' },
      { id: 'w8', compId: 'lcd1', compPin: 'SCL', unoPin: 'A5', color: '#ff6b00' },
      { id: 'w9', compId: 'led1', compPin: 'ANODE', unoPin: 'D13', color: '#ff2d95' },
      { id: 'w10', compId: 'led1', compPin: 'CATHODE', unoPin: 'GND_TOP', color: '#e4e4f4' },
      { id: 'w11', compId: 'buz1', compPin: 'POS', unoPin: 'D8', color: '#ff6b00' },
      { id: 'w12', compId: 'buz1', compPin: 'NEG', unoPin: 'GND1', color: '#e4e4f4' },
    ],
    code: `#include <Wire.h>
#include <LiquidCrystal_I2C.h>

LiquidCrystal_I2C lcd(0x27, 16, 2);
const int trigPin = 9, echoPin = 10, ledPin = 13, buzzerPin = 8;

void setup() {
  Serial.begin(9600);
  pinMode(trigPin, OUTPUT);
  pinMode(echoPin, INPUT);
  pinMode(ledPin, OUTPUT);
  pinMode(buzzerPin, OUTPUT);
  lcd.init(); lcd.backlight();
}

void loop() {
  digitalWrite(trigPin, LOW); delayMicroseconds(2);
  digitalWrite(trigPin, HIGH); delayMicroseconds(10);
  digitalWrite(trigPin, LOW);
  long duration = pulseIn(echoPin, HIGH);
  int distance = duration * 0.034 / 2;

  lcd.setCursor(0, 0);
  lcd.print("Dist: "); lcd.print(distance); lcd.print(" cm   ");
  if (distance < 25) {
    digitalWrite(ledPin, HIGH);
    tone(buzzerPin, 880);
    lcd.setCursor(0, 1); lcd.print("ALERT: TOO CLOSE");
  } else {
    digitalWrite(ledPin, LOW);
    noTone(buzzerPin);
    lcd.setCursor(0, 1); lcd.print("STATUS: CLEAR   ");
  }
  Serial.print("Distance(cm): "); Serial.println(distance);
  delay(250);
}`,
  },
  {
    id: 'climate_relay',
    name: 'DHT22 Climate + Relay Fan',
    desc: 'DHT22 reads Temperature/Humidity, shows on 16x2 LCD, triggers 5V Relay above 30°C.',
    components: [
      { id: 'dht1', type: 'dht22', x: 55, y: 65, value: 32 },
      { id: 'lcd1', type: 'lcd1602', x: 640, y: 55, value: 0 },
      { id: 'rel1', type: 'relay', x: 655, y: 310, value: 0 },
    ],
    wires: [
      { id: 'w1', compId: 'dht1', compPin: 'VCC', unoPin: '5V', color: '#ff2d95' },
      { id: 'w2', compId: 'dht1', compPin: 'DATA', unoPin: 'D2', color: '#39ff14' },
      { id: 'w3', compId: 'dht1', compPin: 'GND', unoPin: 'GND1', color: '#e4e4f4' },
      { id: 'w4', compId: 'lcd1', compPin: 'VCC', unoPin: '5V', color: '#ff2d95' },
      { id: 'w5', compId: 'lcd1', compPin: 'GND', unoPin: 'GND2', color: '#e4e4f4' },
      { id: 'w6', compId: 'lcd1', compPin: 'SDA', unoPin: 'A4', color: '#ff00ff' },
      { id: 'w7', compId: 'lcd1', compPin: 'SCL', unoPin: 'A5', color: '#ff6b00' },
      { id: 'w8', compId: 'rel1', compPin: 'IN', unoPin: 'D7', color: '#ffff00' },
      { id: 'w9', compId: 'rel1', compPin: 'VCC', unoPin: '5V', color: '#ff2d95' },
      { id: 'w10', compId: 'rel1', compPin: 'GND', unoPin: 'GND2', color: '#e4e4f4' },
    ],
    code: `#include <DHT.h>
#include <LiquidCrystal_I2C.h>

DHT dht(2, DHT22);
LiquidCrystal_I2C lcd(0x27, 16, 2);
const int relayPin = 7;

void setup() {
  Serial.begin(9600);
  dht.begin();
  pinMode(relayPin, OUTPUT);
  lcd.init(); lcd.backlight();
}

void loop() {
  float t = dht.readTemperature();
  lcd.setCursor(0, 0); lcd.print("Temp: "); lcd.print(t); lcd.print(" C");
  if (t >= 30.0) {
    digitalWrite(relayPin, HIGH);
    lcd.setCursor(0, 1); lcd.print("COOLING FAN: ON ");
  } else {
    digitalWrite(relayPin, LOW);
    lcd.setCursor(0, 1); lcd.print("COOLING FAN: OFF");
  }
  Serial.print("DHT22 Temp(C): "); Serial.println(t);
  delay(300);
}`,
  },
  {
    id: 'servo_ldr',
    name: 'Potentiometer & Light Servo',
    desc: 'Potentiometer rotates SG90 Servo (0–180°) while LDR dims/brightens RGB LED.',
    components: [
      { id: 'pot1', type: 'pot', x: 55, y: 65, value: 650 },
      { id: 'ldr1', type: 'ldr', x: 55, y: 315, value: 420 },
      { id: 'srv1', type: 'servo', x: 650, y: 65, value: 90 },
      { id: 'rgb1', type: 'rgb_led', x: 650, y: 315, value: 0 },
    ],
    wires: [
      { id: 'w1', compId: 'pot1', compPin: 'VCC', unoPin: '5V', color: '#ff2d95' },
      { id: 'w2', compId: 'pot1', compPin: 'SIG', unoPin: 'A1', color: '#ff00ff' },
      { id: 'w3', compId: 'pot1', compPin: 'GND', unoPin: 'GND1', color: '#e4e4f4' },
      { id: 'w4', compId: 'ldr1', compPin: 'VCC', unoPin: '5V', color: '#ff2d95' },
      { id: 'w5', compId: 'ldr1', compPin: 'AO', unoPin: 'A0', color: '#ffff00' },
      { id: 'w6', compId: 'ldr1', compPin: 'GND', unoPin: 'GND2', color: '#e4e4f4' },
      { id: 'w7', compId: 'srv1', compPin: 'SIG', unoPin: 'D9', color: '#39ff14' },
      { id: 'w8', compId: 'srv1', compPin: 'VCC', unoPin: '5V', color: '#ff2d95' },
      { id: 'w9', compId: 'srv1', compPin: 'GND', unoPin: 'GND1', color: '#e4e4f4' },
      { id: 'w10', compId: 'rgb1', compPin: 'R', unoPin: 'D5', color: '#ff2d95' },
      { id: 'w11', compId: 'rgb1', compPin: 'G', unoPin: 'D6', color: '#39ff14' },
      { id: 'w12', compId: 'rgb1', compPin: 'Y', unoPin: 'D11', color: '#ffff00' },
      { id: 'w13', compId: 'rgb1', compPin: 'GND', unoPin: 'GND_TOP', color: '#e4e4f4' },
    ],
    code: `#include <Servo.h>
Servo myServo;

void setup() {
  Serial.begin(9600);
  myServo.attach(9);
  pinMode(5, OUTPUT); pinMode(6, OUTPUT); pinMode(11, OUTPUT);
}

void loop() {
  int potVal = analogRead(A1);
  int ldrVal = analogRead(A0);
  int angle = map(potVal, 0, 1023, 0, 180);
  myServo.write(angle);

  if (ldrVal < 500) {
    analogWrite(5, 255); analogWrite(6, 60); // Low light -> Pink glow
  } else {
    analogWrite(5, 30); analogWrite(6, 255); // Bright -> Neon Green
  }
  Serial.print("Angle: "); Serial.print(angle);
  Serial.print(" | LDR: "); Serial.println(ldrVal);
  delay(250);
}`,
  },
  {
    id: 'quantum_rng_uno',
    name: 'Quantum RNG → Arduino LEDs',
    desc: 'Runs real Qiskit Hadamard superposition on backend to drive physical Arduino LEDs & LCD!',
    components: [
      { id: 'led1', type: 'led', x: 650, y: 185, value: 0 },
      { id: 'led2', type: 'led', x: 650, y: 315, value: 0 },
      { id: 'lcd1', type: 'lcd1602', x: 45, y: 65, value: 0 },
    ],
    wires: [
      { id: 'w1', compId: 'led1', compPin: 'ANODE', unoPin: 'D13', color: '#ff2d95' },
      { id: 'w2', compId: 'led1', compPin: 'CATHODE', unoPin: 'GND_TOP', color: '#e4e4f4' },
      { id: 'w3', compId: 'led2', compPin: 'ANODE', unoPin: 'D12', color: '#39ff14' },
      { id: 'w4', compId: 'led2', compPin: 'CATHODE', unoPin: 'GND_TOP', color: '#e4e4f4' },
      { id: 'w5', compId: 'lcd1', compPin: 'VCC', unoPin: '5V', color: '#ff2d95' },
      { id: 'w6', compId: 'lcd1', compPin: 'GND', unoPin: 'GND2', color: '#e4e4f4' },
      { id: 'w7', compId: 'lcd1', compPin: 'SDA', unoPin: 'A4', color: '#ff00ff' },
      { id: 'w8', compId: 'lcd1', compPin: 'SCL', unoPin: 'A5', color: '#ff6b00' },
    ],
    code: `// Hybrid Quantum-Arduino Hardware Bridge
// Qiskit AerSimulator prepares Bell/Superposition qubits |q0 q1>
// Measured bits stream over Serial to Arduino pins D13 and D12!
void setup() {
  Serial.begin(9600);
  pinMode(13, OUTPUT);
  pinMode(12, OUTPUT);
}

void loop() {
  if (Serial.available() >= 2) {
    char q0 = Serial.read();
    char q1 = Serial.read();
    digitalWrite(13, q0 == '1' ? HIGH : LOW);
    digitalWrite(12, q1 == '1' ? HIGH : LOW);
  }
}`,
  },
]

export default function ArduinoLab() {
  const [components, setComponents] = useState(ARDUINO_PROJECTS[0].components)
  const [wires, setWires] = useState(ARDUINO_PROJECTS[0].wires)
  const [inoCode, setInoCode] = useState(ARDUINO_PROJECTS[0].code)
  const [activeProject, setActiveProject] = useState(ARDUINO_PROJECTS[0].id)

  // Wiring interaction state
  const [pendingPin, setPendingPin] = useState(null) // { kind: 'comp'|'uno', compId?, pinId }
  const [draggingId, setDraggingId] = useState(null)
  const dragOffset = useRef({ dx: 0, dy: 0 })
  const svgRef = useRef(null)

  // Simulation runtime state
  const [isRunning, setIsRunning] = useState(true)
  const [soundEnabled, setSoundEnabled] = useState(false)
  const [pinStates, setPinStates] = useState({})
  const [lcdLines, setLcdLines] = useState(['QuantumSage Uno', 'Ready to Sim...'])
  const [servoAngle, setServoAngle] = useState(90)
  const [serialLog, setSerialLog] = useState(['[Uno] Booted ATmega328P @ 16 MHz'])
  const [quantumBits, setQuantumBits] = useState('00')
  const audioCtxRef = useRef(null)
  const tickRef = useRef(0)

  const getPinCoords = (compId, pinId) => {
    const comp = components.find((c) => c.id === compId)
    if (!comp) return null
    const spec = CATALOG_MAP[comp.type]
    const pin = spec?.pins.find((p) => p.id === pinId)
    if (!pin) return null
    return { x: comp.x + pin.dx, y: comp.y + pin.dy }
  }

  // Helper: find which Arduino pin a component's pin is wired to
  const getWiredUnoPin = (compId, compPin) => {
    const w = wires.find((item) => item.compId === compId && item.compPin === compPin)
    return w ? w.unoPin : null
  }

  const isPowered = (compId) => {
    const spec = CATALOG_MAP[components.find((c) => c.id === compId)?.type]
    if (!spec) return false
    const needsVcc = spec.pins.some((p) => p.id === 'VCC')
    const needsGnd = spec.pins.some((p) => p.id === 'GND' || p.id === 'NEG' || p.id === 'CATHODE')
    const hasVcc = !needsVcc || Boolean(getWiredUnoPin(compId, 'VCC'))
    const hasGnd =
      !needsGnd ||
      Boolean(getWiredUnoPin(compId, 'GND') || getWiredUnoPin(compId, 'NEG') || getWiredUnoPin(compId, 'CATHODE'))
    return hasVcc && hasGnd
  }

  // Connection diagnostics (flags missing power/ground or duplicate output pins)
  const diagnostics = useMemo(() => {
    const issues = []
    const usedPins = {}
    for (const w of wires) {
      if (!['5V', '3V3', 'GND1', 'GND2', 'GND_TOP', 'A4', 'A5'].includes(w.unoPin)) {
        if (usedPins[w.unoPin]) {
          issues.push(`Pin conflict on ${w.unoPin} (shared by multiple signals).`)
        }
        usedPins[w.unoPin] = w.compId
      }
    }
    for (const c of components) {
      if (c.type !== 'resistor' && !isPowered(c.id)) {
        issues.push(`${CATALOG_MAP[c.type]?.name || c.type} (${c.id}) is missing VCC or GND connection.`)
      }
    }
    return issues
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [components, wires])

  const playBeep = (freq = 880) => {
    if (!soundEnabled) return
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext
      if (!Ctx) return
      if (!audioCtxRef.current) audioCtxRef.current = new Ctx()
      const ctx = audioCtxRef.current
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'square'
      osc.frequency.value = freq
      gain.gain.value = 0.03
      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.start()
      osc.stop(ctx.currentTime + 0.08)
    } catch {
      // ignore autoplay block
    }
  }

  // Real-time Arduino simulation loop
  useEffect(() => {
    if (!isRunning) return
    const timer = setInterval(() => {
      tickRef.current += 1
      const nextPins = {}
      let nextLcd = [...lcdLines]
      let nextServo = servoAngle
      let logEntry = null

      const us = components.find((c) => c.type === 'ultrasonic')
      const dht = components.find((c) => c.type === 'dht22')
      const ldr = components.find((c) => c.type === 'ldr')
      const pot = components.find((c) => c.type === 'pot')
      const pir = components.find((c) => c.type === 'pir')
      const mq2 = components.find((c) => c.type === 'mq2')
      const btn = components.find((c) => c.type === 'button')
      const ir = components.find((c) => c.type === 'ir')
      const soil = components.find((c) => c.type === 'soil')
      const buzzer = components.find((c) => c.type === 'buzzer')

      // Evaluate wired sensors & drive outputs
      if (activeProject === 'quantum_rng_uno') {
        const b0 = quantumBits[0] === '1' ? 1 : 0
        const b1 = quantumBits[1] === '1' ? 1 : 0
        nextPins.D13 = b0
        nextPins.D12 = b1
        nextLcd = [`Quantum |q0q1>: ${quantumBits}`, `D13=${b0 ? 'HIGH' : 'LOW'}  D12=${b1 ? 'HIGH' : 'LOW'}`]
      } else {
        let alertActive = false

        if (us && isPowered(us.id) && getWiredUnoPin(us.id, 'TRIG') && getWiredUnoPin(us.id, 'ECHO')) {
          const dist = Number(us.value)
          alertActive = dist < 25
          nextPins.D13 = alertActive ? 1 : 0
          nextPins.D8 = alertActive ? 1 : 0
          nextLcd = [`Dist: ${dist} cm`, alertActive ? 'ALERT: TOO CLOSE' : 'STATUS: CLEAR']
          if (alertActive && buzzer && isPowered(buzzer.id)) playBeep(880)
          if (tickRef.current % 4 === 0) logEntry = `Distance(cm): ${dist} | Alert=${alertActive}`
        }

        if (dht && isPowered(dht.id) && getWiredUnoPin(dht.id, 'DATA')) {
          const temp = Number(dht.value)
          const relayOn = temp >= 30
          const rel = components.find((c) => c.type === 'relay')
          const relPin = rel ? getWiredUnoPin(rel.id, 'IN') : 'D7'
          if (relPin) nextPins[relPin] = relayOn ? 1 : 0
          nextPins.D13 = relayOn ? 1 : 0
          nextLcd = [`Temp: ${temp.toFixed(1)} C`, relayOn ? 'COOLING FAN: ON' : 'COOLING FAN: OFF']
          if (tickRef.current % 4 === 0) logEntry = `DHT22 Temp: ${temp}°C | Relay=${relayOn ? 'HIGH' : 'LOW'}`
        }

        if (pot && isPowered(pot.id) && getWiredUnoPin(pot.id, 'SIG')) {
          nextServo = Math.round((Number(pot.value) / 1023) * 180)
          if (tickRef.current % 4 === 0) logEntry = `Potentiometer=${pot.value} -> Servo=${nextServo}°`
        }

        if (ldr && isPowered(ldr.id) && getWiredUnoPin(ldr.id, 'AO')) {
          const dark = Number(ldr.value) < 500
          nextPins.D5 = dark ? 1 : 0
          nextPins.D6 = dark ? 0 : 1
          nextPins.D11 = dark ? 1 : 0
        }

        if (pir && isPowered(pir.id) && pir.value === 1) {
          nextPins.D13 = 1
          nextPins.D8 = 1
          if (buzzer && isPowered(buzzer.id)) playBeep(660)
          if (tickRef.current % 4 === 0) logEntry = 'PIR Motion DETECTED!'
        }

        if (mq2 && isPowered(mq2.id) && Number(mq2.value) > 450) {
          nextPins.D13 = 1
          nextPins.D8 = 1
          if (buzzer && isPowered(buzzer.id)) playBeep(980)
          if (tickRef.current % 4 === 0) logEntry = `MQ-2 Gas WARNING: ${mq2.value} ppm`
        }

        if (btn && btn.value === 1) {
          nextPins.D13 = 1
          nextPins.D12 = 1
        }

        if (ir && ir.value === 1) {
          nextPins.D13 = 1
        }

        if (soil && isPowered(soil.id) && Number(soil.value) < 30) {
          nextPins.D7 = 1
        }

        // Default heartbeat blink on D13 if user only placed LED with no sensor trigger
        if (!us && !dht && !pir && !mq2 && !btn && !ir) {
          nextPins.D13 = tickRef.current % 2
        }
      }

      setPinStates(nextPins)
      setLcdLines(nextLcd)
      setServoAngle(nextServo)
      if (logEntry) {
        setSerialLog((prev) => [`[${new Date().toLocaleTimeString()}] ${logEntry}`, ...prev.slice(0, 14)])
      }
    }, 350)

    return () => clearInterval(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isRunning, components, wires, activeProject, quantumBits, soundEnabled])

  const loadProject = (proj) => {
    setActiveProject(proj.id)
    setComponents(proj.components.map((c) => ({ ...c })))
    setWires(proj.wires.map((w) => ({ ...w })))
    setInoCode(proj.code)
    setPendingPin(null)
    setSerialLog([`[Loaded] ${proj.name}`])
  }

  const addComponent = (type) => {
    const spec = CATALOG_MAP[type]
    if (!spec) return
    const id = `${type}_${Date.now().toString().slice(-4)}`
    const idx = components.length
    const col = idx % 2 === 0 ? 45 : 645
    const row = 45 + Math.floor(idx / 2) * 110
    const newComp = {
      id,
      type,
      x: col,
      y: Math.min(row, 430),
      value: spec.defaultValue ?? 0,
    }
    setComponents((prev) => [...prev, newComp])
    setSerialLog((prev) => [`+ Added ${spec.name} (${id}). Click pins to wire or click Auto-Wire.`, ...prev.slice(0, 14)])
  }

  const autoWireComponent = (comp) => {
    const spec = CATALOG_MAP[comp.type]
    if (!spec) return
    const usedByOthers = new Set(
      wires.filter((w) => w.compId !== comp.id).map((w) => w.unoPin)
    )
    const fallbackDigital = ['D2', 'D3', 'D4', 'D5', 'D6', 'D7', 'D8', 'D9', 'D10', 'D11', 'D12', 'D13']
    const fallbackAnalog = ['A0', 'A1', 'A2', 'A3']

    const newWires = []
    spec.pins.forEach((p, idx) => {
      let target = p.defaultUno
      if (!['5V', '3V3', 'GND1', 'GND2', 'GND_TOP', 'A4', 'A5'].includes(target) && usedByOthers.has(target)) {
        const pool = target.startsWith('A') ? fallbackAnalog : fallbackDigital
        target = pool.find((cand) => !usedByOthers.has(cand)) || target
      }
      usedByOthers.add(target)
      newWires.push({
        id: `w_${comp.id}_${p.id}_${Date.now()}`,
        compId: comp.id,
        compPin: p.id,
        unoPin: target,
        color: WIRE_COLORS[idx % WIRE_COLORS.length],
      })
    })

    setWires((prev) => [...prev.filter((w) => w.compId !== comp.id), ...newWires])
    setSerialLog((prev) => [`⚡ Auto-wired ${spec.name} to Arduino Uno pins.`, ...prev.slice(0, 14)])
  }

  const handlePinClick = (kind, compId, pinId) => {
    if (!pendingPin) {
      setPendingPin({ kind, compId, pinId })
      return
    }
    if (pendingPin.kind === kind && pendingPin.compId === compId && pendingPin.pinId === pinId) {
      setPendingPin(null)
      return
    }
    // Complete connection if one side is component and one side is Uno
    if (pendingPin.kind !== kind) {
      const cSide = kind === 'comp' ? { compId, pinId } : { compId: pendingPin.compId, pinId: pendingPin.pinId }
      const uSide = kind === 'uno' ? pinId : pendingPin.pinId
      const newWire = {
        id: `w_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        compId: cSide.compId,
        compPin: cSide.pinId,
        unoPin: uSide,
        color: WIRE_COLORS[wires.length % WIRE_COLORS.length],
      }
      setWires((prev) => [
        ...prev.filter((w) => !(w.compId === cSide.compId && w.compPin === cSide.pinId)),
        newWire,
      ])
      setPendingPin(null)
    } else {
      // Switch selection to new pin on same side
      setPendingPin({ kind, compId, pinId })
    }
  }

  const handleSvgMouseMove = (e) => {
    if (!draggingId || !svgRef.current) return
    const rect = svgRef.current.getBoundingClientRect()
    const scaleX = 860 / rect.width
    const scaleY = 530 / rect.height
    const x = Math.max(10, Math.min(730, (e.clientX - rect.left) * scaleX - dragOffset.current.dx))
    const y = Math.max(10, Math.min(440, (e.clientY - rect.top) * scaleY - dragOffset.current.dy))
    setComponents((prev) => prev.map((c) => (c.id === draggingId ? { ...c, x, y } : c)))
  }

  const triggerQuantumBits = async () => {
    try {
      const res = await api.runCircuit({ preset: 'bell', shots: 1 })
      const counts = res?.results?.counts || {}
      const bit = Object.keys(counts)[0] || '11'
      setQuantumBits(bit)
      setActiveProject('quantum_rng_uno')
      setSerialLog((prev) => [`[Qiskit Aer] Sampled Bell state |${bit}> -> D13=${bit[0]}, D12=${bit[1]}`, ...prev.slice(0, 14)])
    } catch (err) {
      setSerialLog((prev) => [`[Quantum Error] ${err.message}`, ...prev.slice(0, 14)])
    }
  }

  const downloadSketch = () => {
    const blob = new Blob([inoCode], { type: 'text/plain' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${activeProject || 'quantumsage_uno'}.ino`
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="space-y-6">
      {/* Top Toolbar: Presets & Simulation Controls */}
      <div className="glass-card flex flex-wrap items-center justify-between gap-4 rounded-2xl p-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-bold uppercase tracking-wider text-[#ff6b00]">
            Uno Projects:
          </span>
          {ARDUINO_PROJECTS.map((proj) => (
            <button
              key={proj.id}
              onClick={() => loadProject(proj)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                activeProject === proj.id
                  ? 'bg-[#ff2d95] text-white shadow-neon-pink'
                  : 'border border-white/10 bg-[#141420] text-[#d6d6e8] hover:border-[#39ff14]/50'
              }`}
            >
              {proj.name}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={triggerQuantumBits}
            className="flex items-center gap-1.5 rounded-xl border border-[#ff00ff]/50 bg-[#ff00ff]/15 px-3 py-2 text-xs font-semibold text-[#ff00ff] hover:bg-[#ff00ff]/25"
            title="Use Qiskit AerSimulator to drive physical Uno pins"
          >
            <Sparkles className="h-3.5 w-3.5" /> Pulse Quantum Bits
          </button>

          <button
            onClick={() => setSoundEnabled((v) => !v)}
            className="rounded-xl border border-white/15 bg-[#12121d] p-2 text-xs text-[#d6d6e8] hover:text-[#ffff00]"
            title="Toggle Buzzer Audio"
          >
            {soundEnabled ? <Volume2 className="h-4 w-4 text-[#ffff00]" /> : <VolumeX className="h-4 w-4" />}
          </button>

          <button
            onClick={() => setIsRunning((v) => !v)}
            className={`flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition ${
              isRunning
                ? 'border border-[#ff6b00]/60 bg-[#ff6b00]/20 text-[#ff6b00]'
                : 'bg-gradient-to-r from-[#39ff14] to-[#ffff00] text-[#0a0a0f]'
            }`}
          >
            {isRunning ? <Square className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            {isRunning ? 'Stop Simulation' : 'Start Simulation'}
          </button>
        </div>
      </div>

      {/* Main Grid: Elements Palette + Interactive SVG Board */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Elements & Sensors Palette */}
        <div className="glass-card space-y-4 rounded-2xl p-4 lg:col-span-3">
          <div>
            <h3 className="font-heading text-xs font-bold uppercase tracking-wider text-[#39ff14]">
              Elements & Sensors Library
            </h3>
            <p className="mt-1 text-[11px] text-[#9b9bb4]">
              Click any element to place it on the workbench, drag to position, and click pins to wire.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-1.5 max-h-[340px] overflow-y-auto pr-1">
            {COMPONENT_CATALOG.map((item) => (
              <button
                key={item.type}
                onClick={() => addComponent(item.type)}
                className="flex flex-col items-start rounded-xl border border-white/10 bg-[#11111a] p-2 text-left transition hover:border-[#39ff14]/60 hover:bg-[#161624]"
              >
                <span className="text-[10px] font-mono uppercase" style={{ color: item.color }}>
                  {item.category}
                </span>
                <span className="mt-0.5 flex items-center gap-1 text-[11px] font-semibold text-white">
                  <Plus className="h-3 w-3 text-[#39ff14]" /> {item.name}
                </span>
              </button>
            ))}
          </div>

          {/* Interactive Sensor Sliders for Placed Sensors */}
          <div className="border-t border-white/10 pt-3 space-y-3">
            <h4 className="text-[11px] font-bold uppercase tracking-wider text-[#ff2d95]">
              Live Sensor Inputs
            </h4>
            {components.filter((c) => CATALOG_MAP[c.type]?.unit).length === 0 && (
              <p className="text-[11px] text-[#7d7d96]">Add a sensor or button to adjust live inputs.</p>
            )}
            {components
              .filter((c) => CATALOG_MAP[c.type]?.unit)
              .map((c) => {
                const spec = CATALOG_MAP[c.type]
                return (
                  <div key={c.id} className="rounded-xl border border-white/10 bg-[#0c0c13] p-2.5 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-white">{spec.name}</span>
                      <span className="font-mono text-[11px] text-[#39ff14]">
                        {spec.unit === 'bool' ? (c.value ? 'HIGH (1)' : 'LOW (0)') : `${c.value} ${spec.unit}`}
                      </span>
                    </div>
                    {spec.unit === 'bool' ? (
                      <button
                        onClick={() =>
                          setComponents((prev) =>
                            prev.map((item) => (item.id === c.id ? { ...item, value: item.value ? 0 : 1 } : item))
                          )
                        }
                        className={`mt-2 w-full rounded-lg py-1.5 text-[11px] font-bold ${
                          c.value ? 'bg-[#39ff14] text-[#0a0a0f]' : 'border border-white/15 text-[#c8c8dc]'
                        }`}
                      >
                        {c.value ? 'Triggered (Click to Release)' : 'Click to Trigger'}
                      </button>
                    ) : (
                      <input
                        type="range"
                        min={spec.min}
                        max={spec.max}
                        value={c.value}
                        onChange={(e) =>
                          setComponents((prev) =>
                            prev.map((item) =>
                              item.id === c.id ? { ...item, value: Number(e.target.value) } : item
                            )
                          )
                        }
                        className="mt-1.5 w-full accent-[#ff2d95]"
                      />
                    )}
                  </div>
                )
              })}
          </div>
        </div>

        {/* Interactive SVG Arduino Uno Workbench */}
        <div className="space-y-4 lg:col-span-9">
          <div className="glass-card rounded-2xl p-4">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2">
                <Cpu className="h-4 w-4 text-[#39ff14]" />
                <span className="font-heading font-bold text-white">
                  Arduino Uno R3 Interactive Workbench
                </span>
                {pendingPin && (
                  <span className="animate-pulse rounded-full border border-[#ffff00]/60 bg-[#ffff00]/15 px-2.5 py-0.5 font-mono text-[11px] text-[#ffff00]">
                    Wiring from {pendingPin.kind === 'uno' ? `Uno.${pendingPin.pinId}` : `${pendingPin.compId}.${pendingPin.pinId}`} → click destination pin
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2">
                {pendingPin && (
                  <button
                    onClick={() => setPendingPin(null)}
                    className="rounded-lg border border-white/15 px-2.5 py-1 text-[11px] text-[#ff2d95]"
                  >
                    Cancel Wire
                  </button>
                )}
                <button
                  onClick={() => {
                    setComponents([])
                    setWires([])
                    setPendingPin(null)
                  }}
                  className="flex items-center gap-1 rounded-lg border border-white/10 px-2.5 py-1 text-[11px] text-[#b5b5c9] hover:text-[#ff2d95]"
                >
                  <RotateCcw className="h-3 w-3" /> Clear Board
                </button>
              </div>
            </div>

            <div className="overflow-x-auto rounded-xl border border-white/10 bg-[#08080d]">
              <svg
                ref={svgRef}
                viewBox="0 0 860 530"
                className="w-full min-w-[680px] select-none"
                onMouseMove={handleSvgMouseMove}
                onMouseUp={() => setDraggingId(null)}
                onMouseLeave={() => setDraggingId(null)}
              >
                {/* Breadboard Dot Grid */}
                <defs>
                  <pattern id="unoGrid" width="24" height="24" patternUnits="userSpaceOnUse">
                    <circle cx="12" cy="12" r="1" fill="rgba(255,45,149,0.16)" />
                  </pattern>
                </defs>
                <rect width="860" height="530" fill="url(#unoGrid)" />

                {/* ARDUINO UNO R3 PCB (Dark Obsidian + Neon Green/Gold accents, NO BLUE) */}
                <g>
                  <rect
                    x={UNO_X}
                    y={UNO_Y}
                    width={UNO_W}
                    height={UNO_H}
                    rx={12}
                    fill="#121c18"
                    stroke="#39ff14"
                    strokeWidth="2"
                  />
                  {/* USB-B Port */}
                  <rect x={UNO_X - 18} y={UNO_Y + 34} width={44} height={48} rx={4} fill="#3a3a4a" stroke="#9999ad" strokeWidth="1.5" />
                  <text x={UNO_X + 4} y={UNO_Y + 62} textAnchor="middle" fill="#e4e4f4" fontSize="9" fontFamily="monospace">USB</text>
                  {/* Barrel Power Jack */}
                  <rect x={UNO_X - 14} y={UNO_Y + 148} width={44} height={36} rx={4} fill="#252530" stroke="#78788a" strokeWidth="1.5" />
                  {/* Reset Button */}
                  <circle cx={UNO_X + 26} cy={UNO_Y + 18} r={10} fill="#2a2a38" stroke="#ff2d95" strokeWidth="1.5" />
                  <circle cx={UNO_X + 26} cy={UNO_Y + 18} r={4} fill="#ff2d95" />
                  {/* ATmega328P Chip */}
                  <rect x={UNO_X + 135} y={UNO_Y + 95} width={150} height={40} rx={4} fill="#0a0a0f" stroke="#555568" strokeWidth="1.5" />
                  <text x={UNO_X + 210} y={UNO_Y + 119} textAnchor="middle" fill="#a1a1b5" fontSize="10" fontFamily="JetBrains Mono, monospace">
                    ATMEGA328P-PU
                  </text>
                  {/* Uno Branding */}
                  <text x={UNO_X + 86} y={UNO_Y + 66} fill="#39ff14" fontSize="15" fontWeight="800" fontFamily="Orbitron, sans-serif">
                    ARDUINO UNO R3
                  </text>
                  <text x={UNO_X + 86} y={UNO_Y + 82} fill="#ff2d95" fontSize="9" fontFamily="JetBrains Mono, monospace">
                    QUANTUMSAGE HARDWARE LAB
                  </text>

                  {/* Built-in ON LED & L (D13) LED */}
                  <circle cx={UNO_X + 322} cy={UNO_Y + 62} r={5} fill="#39ff14" />
                  <text x={UNO_X + 332} y={UNO_Y + 65} fill="#a1a1b5" fontSize="8" fontFamily="monospace">ON</text>
                  <circle
                    cx={UNO_X + 159}
                    cy={UNO_Y + 46}
                    r={6}
                    fill={pinStates.D13 ? '#ffff00' : '#3a3514'}
                    stroke="#ffff00"
                    strokeWidth="1"
                  />
                  <text x={UNO_X + 168} y={UNO_Y + 49} fill="#ffff00" fontSize="8" fontFamily="monospace">L(13)</text>

                  {/* Uno Pin Headers */}
                  {UNO_PINS.map((pin) => {
                    const isSelected = pendingPin?.kind === 'uno' && pendingPin.pinId === pin.id
                    const isActiveHigh = pinStates[pin.id] === 1
                    return (
                      <g
                        key={pin.id}
                        className="cursor-pointer"
                        onClick={() => handlePinClick('uno', null, pin.id)}
                      >
                        <rect
                          x={pin.x - 6}
                          y={pin.y - 6}
                          width={12}
                          height={12}
                          rx={2}
                          fill={isSelected ? '#ffff00' : isActiveHigh ? '#39ff14' : '#14141d'}
                          stroke={pin.type === 'power' ? '#ff2d95' : pin.type === 'gnd' ? '#e4e4f4' : '#39ff14'}
                          strokeWidth="1.5"
                        />
                        <text
                          x={pin.x}
                          y={pin.y < UNO_Y + 100 ? pin.y + 16 : pin.y - 11}
                          textAnchor="middle"
                          fill="#d6d6e8"
                          fontSize="7.5"
                          fontFamily="JetBrains Mono, monospace"
                        >
                          {pin.label}
                        </text>
                      </g>
                    )
                  })}
                </g>

                {/* JUMPER WIRES (Smooth Bezier Paths) */}
                {wires.map((w) => {
                  const p1 = getPinCoords(w.compId, w.compPin)
                  const p2 = UNO_PIN_MAP[w.unoPin]
                  if (!p1 || !p2) return null
                  const midY = (p1.y + p2.y) / 2
                  const pathD = `M ${p1.x} ${p1.y} C ${p1.x} ${midY}, ${p2.x} ${midY}, ${p2.x} ${p2.y}`
                  return (
                    <g
                      key={w.id}
                      className="cursor-pointer"
                      onClick={() => setWires((prev) => prev.filter((item) => item.id !== w.id))}
                    >
                      <path d={pathD} fill="none" stroke={w.color} strokeWidth="3" strokeOpacity="0.88" />
                      <title>Click wire to disconnect ({w.compId}.{w.compPin} ↔ Uno.{w.unoPin})</title>
                    </g>
                  )
                })}

                {/* PLACED COMPONENTS & SENSORS */}
                {components.map((comp) => {
                  const spec = CATALOG_MAP[comp.type]
                  if (!spec) return null
                  const powered = isPowered(comp.id)
                  const sigPin = getWiredUnoPin(comp.id, spec.pins[0]?.id)
                  const isHigh = Boolean(pinStates[sigPin]) && powered

                  return (
                    <g
                      key={comp.id}
                      transform={`translate(${comp.x}, ${comp.y})`}
                      className="cursor-grab active:cursor-grabbing"
                      onMouseDown={(e) => {
                        if (e.target.dataset.pin === 'true') return
                        const rect = svgRef.current.getBoundingClientRect()
                        const scaleX = 860 / rect.width
                        const scaleY = 530 / rect.height
                        dragOffset.current = {
                          dx: (e.clientX - rect.left) * scaleX - comp.x,
                          dy: (e.clientY - rect.top) * scaleY - comp.y,
                        }
                        setDraggingId(comp.id)
                      }}
                    >
                      <rect
                        width={spec.width}
                        height={spec.height}
                        rx={10}
                        fill="#141422"
                        stroke={powered ? spec.color : '#555568'}
                        strokeWidth="1.8"
                      />
                      <text
                        x={spec.width / 2}
                        y={16}
                        textAnchor="middle"
                        fill="#ffffff"
                        fontSize="10"
                        fontWeight="700"
                        fontFamily="Space Grotesk, sans-serif"
                      >
                        {spec.name}
                      </text>

                      {/* Component-Specific Live Visuals */}
                      {comp.type === 'led' && (
                        <circle
                          cx={spec.width / 2}
                          cy={38}
                          r={12}
                          fill={isHigh ? '#ff2d95' : '#2d1422'}
                          stroke="#ff2d95"
                          strokeWidth="1.8"
                        />
                      )}

                      {comp.type === 'rgb_led' && (
                        <circle
                          cx={spec.width / 2}
                          cy={38}
                          r={12}
                          fill={
                            powered
                              ? pinStates[getWiredUnoPin(comp.id, 'R')]
                                ? '#ff2d95'
                                : pinStates[getWiredUnoPin(comp.id, 'G')]
                                ? '#39ff14'
                                : '#ff00ff'
                              : '#241428'
                          }
                          stroke="#ffffff"
                          strokeWidth="1.4"
                        />
                      )}

                      {comp.type === 'buzzer' && (
                        <g>
                          <circle cx={spec.width / 2} cy={38} r={12} fill="#1f1510" stroke="#ff6b00" strokeWidth="1.8" />
                          {isHigh && (
                            <circle cx={spec.width / 2} cy={38} r={17} fill="none" stroke="#ffff00" strokeWidth="1.4" strokeDasharray="3 2" />
                          )}
                        </g>
                      )}

                      {comp.type === 'servo' && (
                        <g transform={`translate(${spec.width / 2}, 40)`}>
                          <circle r={11} fill="#252532" stroke="#ffff00" strokeWidth="1.5" />
                          <line
                            x1={0}
                            y1={0}
                            x2={18 * Math.cos(((servoAngle - 90) * Math.PI) / 180)}
                            y2={18 * Math.sin(((servoAngle - 90) * Math.PI) / 180)}
                            stroke="#39ff14"
                            strokeWidth="3"
                            strokeLinecap="round"
                          />
                        </g>
                      )}

                      {comp.type === 'lcd1602' && (
                        <g>
                          <rect x={10} y={22} width={spec.width - 20} height={36} rx={4} fill={powered ? '#142a12' : '#0b100c'} stroke="#39ff14" strokeWidth="1" />
                          <text x={16} y={36} fill="#39ff14" fontSize="9.5" fontFamily="JetBrains Mono, monospace">
                            {powered ? lcdLines[0].slice(0, 16) : 'NO POWER'}
                          </text>
                          <text x={16} y={51} fill="#ffff00" fontSize="9" fontFamily="JetBrains Mono, monospace">
                            {powered ? lcdLines[1].slice(0, 16) : 'Wire VCC/GND'}
                          </text>
                        </g>
                      )}

                      {comp.type === 'relay' && (
                        <rect
                          x={spec.width / 2 - 14}
                          y={26}
                          width={28}
                          height={20}
                          rx={4}
                          fill={pinStates[getWiredUnoPin(comp.id, 'IN')] && powered ? '#39ff14' : '#261420'}
                          stroke="#ff2d95"
                        />
                      )}

                      {spec.unit && (
                        <text x={spec.width / 2} y={42} textAnchor="middle" fill={spec.color} fontSize="11" fontWeight="700" fontFamily="JetBrains Mono, monospace">
                          {spec.unit === 'bool' ? (comp.value ? 'ACTIVE' : 'IDLE') : `${comp.value} ${spec.unit}`}
                        </text>
                      )}

                      {/* Component Pins */}
                      {spec.pins.map((p) => {
                        const isSel =
                          pendingPin?.kind === 'comp' &&
                          pendingPin.compId === comp.id &&
                          pendingPin.pinId === p.id
                        return (
                          <g
                            key={p.id}
                            className="cursor-pointer"
                            onClick={(e) => {
                              e.stopPropagation()
                              handlePinClick('comp', comp.id, p.id)
                            }}
                          >
                            <circle
                              data-pin="true"
                              cx={p.dx}
                              cy={p.dy}
                              r={5.5}
                              fill={isSel ? '#ffff00' : '#0a0a0f'}
                              stroke={spec.color}
                              strokeWidth="2"
                            />
                            <text
                              x={p.dx}
                              y={p.dy - 9}
                              textAnchor="middle"
                              fill="#c8c8dc"
                              fontSize="7.5"
                              fontFamily="JetBrains Mono, monospace"
                            >
                              {p.label}
                            </text>
                          </g>
                        )
                      })}
                    </g>
                  )
                })}
              </svg>
            </div>
          </div>

          {/* Wiring Diagnostics + Quick Component Actions */}
          <div className="grid gap-4 md:grid-cols-2">
            {/* Connections & Auto-Wire Panel */}
            <div className="glass-card rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="flex items-center gap-1.5 font-heading text-xs font-bold uppercase tracking-wider text-[#ff2d95]">
                  <Cable className="h-4 w-4" /> Pin-to-Pin Connection Table ({wires.length} wires)
                </h3>
                {diagnostics.length === 0 ? (
                  <span className="inline-flex items-center gap-1 text-[11px] text-[#39ff14]">
                    <CheckCircle2 className="h-3.5 w-3.5" /> Circuit Valid
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-[11px] text-[#ffff00]">
                    <AlertTriangle className="h-3.5 w-3.5" /> {diagnostics.length} Warning(s)
                  </span>
                )}
              </div>

              {diagnostics.length > 0 && (
                <div className="rounded-xl border border-[#ffff00]/35 bg-[#ffff00]/5 p-2.5 text-[11px] text-[#ffff00] space-y-1">
                  {diagnostics.map((d, i) => (
                    <p key={i}>• {d}</p>
                  ))}
                </div>
              )}

              {/* Quick Auto-Wire / Remove Component Bar */}
              <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1">
                {components.map((c) => {
                  const spec = CATALOG_MAP[c.type]
                  return (
                    <div key={c.id} className="flex items-center justify-between rounded-lg border border-white/10 bg-[#0d0d15] px-2.5 py-1.5 text-xs">
                      <span className="font-medium text-white">
                        {spec?.name} <span className="font-mono text-[10px] text-[#8f8fa6]">({c.id})</span>
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => autoWireComponent(c)}
                          className="inline-flex items-center gap-1 rounded border border-[#39ff14]/45 bg-[#39ff14]/10 px-2 py-0.5 text-[10px] font-semibold text-[#39ff14] hover:bg-[#39ff14]/20"
                        >
                          <Zap className="h-3 w-3" /> Auto-Wire
                        </button>
                        <button
                          onClick={() => {
                            setComponents((prev) => prev.filter((item) => item.id !== c.id))
                            setWires((prev) => prev.filter((w) => w.compId !== c.id))
                          }}
                          className="rounded p-1 text-[#ff2d95] hover:bg-[#ff2d95]/15"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  )
                })}
              </div>

              {/* Active Wires list */}
              <div className="flex flex-wrap gap-1.5 pt-1">
                {wires.map((w) => (
                  <button
                    key={w.id}
                    onClick={() => setWires((prev) => prev.filter((item) => item.id !== w.id))}
                    className="inline-flex items-center gap-1 rounded-md border border-white/10 bg-[#12121d] px-2 py-0.5 font-mono text-[10px] text-[#e4e4f4] hover:border-[#ff2d95]"
                    title="Click to remove wire"
                  >
                    <span className="h-2 w-2 rounded-full" style={{ backgroundColor: w.color }} />
                    {w.compId}.{w.compPin} → {w.unoPin} ×
                  </button>
                ))}
              </div>
            </div>

            {/* Arduino .ino Sketch & Serial Monitor */}
            <div className="glass-card rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="flex items-center gap-1.5 font-heading text-xs font-bold uppercase tracking-wider text-[#39ff14]">
                  <Activity className="h-4 w-4" /> Arduino C++ (.ino) & Serial Monitor
                </h3>
                <button
                  onClick={downloadSketch}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#ff2d95]/40 px-2.5 py-1 text-[11px] text-[#ff2d95] hover:bg-[#ff2d95]/15"
                >
                  <Download className="h-3 w-3" /> .ino
                </button>
              </div>

              <textarea
                rows={7}
                value={inoCode}
                onChange={(e) => setInoCode(e.target.value)}
                className="w-full rounded-xl border border-white/10 bg-[#08080e] p-2.5 font-mono text-[11px] leading-relaxed text-[#f4f4f8] focus:border-[#39ff14] focus:outline-none"
              />

              <div className="rounded-xl border border-white/10 bg-[#07070b] p-2.5">
                <p className="font-mono text-[10px] font-bold uppercase text-[#ffff00]">
                  Serial Monitor (9600 baud)
                </p>
                <div className="mt-1 max-h-24 overflow-y-auto font-mono text-[11px] text-[#39ff14] space-y-0.5">
                  {serialLog.map((line, i) => (
                    <div key={i}>{line}</div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
