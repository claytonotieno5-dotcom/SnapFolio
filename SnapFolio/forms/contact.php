<?php
header('Content-Type: application/json; charset=utf-8');

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
  http_response_code(405);
  echo json_encode(['error' => 'Method not allowed']);
  exit;
}

if (!empty($_POST['website'])) {
  http_response_code(400);
  echo json_encode(['error' => 'Spam detected']);
  exit;
}

$name = trim($_POST['name'] ?? '');
$email = trim($_POST['email'] ?? '');
$subject = trim($_POST['subject'] ?? '');
$message = trim($_POST['message'] ?? '');

if ($name === '' || $subject === '' || $message === '' || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
  http_response_code(422);
  echo json_encode(['error' => 'Invalid form data']);
  exit;
}

$receivingEmail = getenv('PORTFOLIO_RECEIVING_EMAIL') ?: 'claytonotieno5@gmail.com';
$safeName = str_replace(["\r", "\n"], ' ', $name);
$safeEmail = str_replace(["\r", "\n"], '', $email);
$safeSubject = 'Portfolio: ' . str_replace(["\r", "\n"], ' ', $subject);
$body = "Name: {$safeName}\nEmail: {$safeEmail}\n\nMessage:\n{$message}\n";
$headers = "From: Website Contact <{$receivingEmail}>\r\nReply-To: {$safeEmail}\r\nContent-Type: text/plain; charset=UTF-8";

if (!mail($receivingEmail, $safeSubject, $body, $headers)) {
  http_response_code(502);
  echo json_encode(['error' => 'Email delivery is not configured']);
  exit;
}

echo json_encode(['success' => true]);
